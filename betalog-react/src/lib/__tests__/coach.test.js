import { describe, it, expect, afterEach } from 'vitest'
import { vi } from 'vitest'
import {
  buildContext, capNote, NOTE_MAX, isBackgroundHang, BACKGROUND_HANG_MAX,
  parseRetryAfter, parseRateLimit, formatWait, coachErrorMessage,
  callGroqWithRetry, RETRY_MAX_WAIT_SEC, RETRY_MAX_ATTEMPTS,
  groqBody, TRUNCATED_MAX_TOKENS, GROQ_MODEL,
  getPersona, parseAnalysis,
  TIP_MAX_TOKENS, ANALYSIS_MAX_TOKENS,
  coachConfig, keyVerdict, sessionPrompt, parseSessionAnswer, SESSION_SCHEMA, coachModelLabel, claudeBody, claudeText, claudeErrorText, coachSystemPrompt,
  monthlyLines, lastLoggedLine, longestGap, weightTrendLine, alcoholLine, offPeriodLines,
  THIN_LOG_SESSIONS, READING_THE_LOG,
  CLAUDE_MODELS, CLAUDE_DEFAULT_MODEL, ANALYSIS_SCHEMA, isClaudeModel,
  tipPrompt, cleanTip,
} from '../coach'

// Groq's 429 body, verbatim shape, for the tests below.
const GROQ_429 = (scope, limit, used, requested, wait) =>
  'Rate limit reached for model `openai/gpt-oss-120b` in organization `org_01k` service tier `on_demand` on ' +
  scope + ': Limit ' + limit + ', Used ' + used + ', Requested ' + requested +
  '. Please try again in ' + wait + '. Need more tokens? Upgrade to Dev Tier today at https://console.groq.com/settings/billing'

const daysAgo = (n) => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return d.toISOString().slice(0, 10)
}

const gym = (n, extra = {}) => ({
  date: daysAgo(n), type: 'gym', difficulty: 3,
  exercises: [{ name: 'Pullups', sets: [{}, {}, {}] }], ...extra,
})

const climb = (n, extra = {}) => ({
  date: daysAgo(n), type: 'climb', difficulty: 4,
  climbs: [
    { grade: 'V4', outcome: 'flash' },
    { grade: 'V4', outcome: 'flash' },
    { grade: 'V5', outcome: 'fail' },
  ], ...extra,
})

describe('capNote', () => {
  it('leaves short notes alone', () => {
    expect(capNote('felt strong')).toBe('felt strong')
  })

  it('collapses whitespace so newlines do not pad the prompt', () => {
    expect(capNote('felt\n\n  strong   today')).toBe('felt strong today')
  })

  it('truncates long notes to the cap', () => {
    const long = 'a'.repeat(NOTE_MAX + 500)
    const out  = capNote(long)
    expect(out.length).toBe(NOTE_MAX)
    expect(out.endsWith('…')).toBe(true)
  })

  it('handles missing notes', () => {
    expect(capNote(null)).toBe('')
    expect(capNote(undefined)).toBe('')
    expect(capNote('')).toBe('')
  })
})

describe('buildContext', () => {
  it('reports no activity when nothing is in range', () => {
    const out = buildContext([gym(90)], null, [], [])
    expect(out).toContain('No sessions in the last 30 days')
  })

  it('counts sessions by type over 30 days', () => {
    const out = buildContext([gym(2), climb(4), gym(20)], null, [], [])
    expect(out).toContain('LAST 30 DAYS: 3 sessions')
    expect(out).toContain('gym:2')
    expect(out).toContain('climb:1')
  })

  it('splits the last 14 days from prior history', () => {
    const out = buildContext([gym(3), gym(20)], null, [], [])
    expect(out).toContain('LAST 14 DAYS — PRIMARY FOCUS')
    expect(out).toContain('PRIOR HISTORY 15–30 DAYS AGO')
  })

  it('groups climbs by grade and outcome', () => {
    const out = buildContext([climb(3)], null, [], [])
    expect(out).toContain('2x V4 flash')
    expect(out).toContain('1x V5 fail')
  })

  it('names a repeat as already sent, so the model never reads it as a new send (BTL-B126)', () => {
    const out = buildContext([climb(3, { climbs: [{ grade: 'V4', outcome: 'repeat' }, { grade: 'V4', outcome: 'sent' }] })], null, [], [])
    expect(out).toContain('1x V4 repeat (already sent)')
    expect(out).toContain('1x V4 sent')
  })

  it('caps notes inside the prompt', () => {
    const out = buildContext([gym(2, { notes: 'x'.repeat(1000) })], null, [], [])
    expect(out).not.toContain('x'.repeat(NOTE_MAX + 1))
    expect(out).toContain('…')
  })

  it('includes the athlete profile and BMI when both measurements exist', () => {
    const out = buildContext([gym(2)], { name: 'Ben', heightCm: 180, weightKg: 81 }, [], [])
    expect(out).toContain('Name: Ben')
    expect(out).toContain('BMI: 25.0')
  })

  describe('summary detail', () => {
    const sessions = [gym(1), climb(3), gym(6), gym(20, { notes: 'a long note '.repeat(40) })]

    it('keeps the aggregate lines', () => {
      const out = buildContext(sessions, null, [], [], { detail: 'summary' })
      expect(out).toContain('LAST 30 DAYS: 4 sessions')
      expect(out).toContain('MOST RECENT SESSIONS')
    })

    it('drops the per-session detail blocks', () => {
      const out = buildContext(sessions, null, [], [], { detail: 'summary' })
      expect(out).not.toContain('LAST 14 DAYS — PRIMARY FOCUS')
      expect(out).not.toContain('PRIOR HISTORY')
      expect(out).not.toContain('notes:')
    })

    it('is substantially cheaper than the full context', () => {
      const full    = buildContext(sessions, null, [], [])
      const summary = buildContext(sessions, null, [], [], { detail: 'summary' })
      expect(summary.length).toBeLessThan(full.length * 0.75)
    })

    it('still names the terminology so the model does not confuse gym with climbing', () => {
      const out = buildContext(sessions, null, [], [], { detail: 'summary' })
      expect(out).toContain('TERMINOLOGY')
    })
  })

  describe('hangboard intensity', () => {
    const SUBMAX = {
      id: 'dr-submax', type: 'hangboard', name: 'Sub-Max Repeaters',
      description: 'Tendon conditioning through low-load, high-frequency stimulus. You\'re not training to failure.',
    }
    const hang = (n, feel, extra = {}) => ({
      date: daysAgo(n), type: 'hangboard', difficulty: feel, routineId: SUBMAX.id,
      routineName: SUBMAX.name, exercises: [], climbs: [],
      hangGrips: [{ gripName: '4 Finger · Half Crimp · 30mm', sets: 1, reps: 6, weightMode: 'bodyweight', weightKg: 0 }],
      ...extra,
    })

    it('treats feel 1–2 as background and 3+ as load', () => {
      expect(BACKGROUND_HANG_MAX).toBe(2)
      expect(isBackgroundHang(hang(1, 1))).toBe(true)
      expect(isBackgroundHang(hang(1, 2))).toBe(true)
      expect(isBackgroundHang(hang(1, 3))).toBe(false)
      expect(isBackgroundHang(hang(1, null))).toBe(false)
      expect(isBackgroundHang(gym(1, { difficulty: 1 }))).toBe(false)
    })

    it('marks background hang sessions and counts them in the 30-day line', () => {
      const out = buildContext([hang(1, 2), hang(2, 4), climb(3)], null, [], [])
      expect(out).toContain('hang:2 (1 low-intensity background)')
      expect(out).toContain('hangboard | LOW-INTENSITY | effort:2/5')
      expect(out).not.toContain('hangboard | LOW-INTENSITY | effort:4/5')
    })

    it('reports effort per type so easy hangs do not drag climbing effort down', () => {
      const out = buildContext([hang(1, 1), hang(2, 1), climb(3)], null, [], [])
      expect(out).toContain('Avg effort by type: climb 4.0/5, hang 1.0/5')
      expect(out).not.toMatch(/Average effort: /)
    })

    it('leaves background hangs out of the rest gap, but not hard ones', () => {
      // Climbs 2 days apart with easy hangs in between: gap stays 2.0. (Four
      // training days, the least an average rest is reported from.)
      const easy = buildContext([climb(1), hang(2, 2), climb(3), climb(5), climb(7)], null, [], [])
      expect(easy).toContain('low-intensity hangs): 2.0 days')
      const hard = buildContext([climb(1), hang(2, 4), climb(3), hang(4, 4)], null, [], [])
      expect(hard).toContain('low-intensity hangs): 1.0 days')
    })

    it('says what each hang routine used is for, first sentence only', () => {
      const other = { id: 'unused', type: 'hangboard', name: 'Max Hangs', description: 'High-intensity.' }
      const out = buildContext([hang(1, 2)], null, [], [], { routines: [SUBMAX, other] })
      expect(out).toContain('HANG ROUTINES')
      expect(out).toContain('- Sub-Max Repeaters: Tendon conditioning through low-load, high-frequency stimulus.')
      expect(out).not.toContain('not training to failure')
      expect(out).not.toContain('Max Hangs:')
    })

    it('shows added or assisted load on grips', () => {
      const g = { gripName: 'Front 3', sets: 1, reps: 6 }
      const out = buildContext([
        hang(1, 3, { hangGrips: [{ ...g, weightMode: 'added', weightKg: 10 }] }),
        hang(2, 1, { hangGrips: [{ ...g, weightMode: 'assisted', weightKg: 20 }] }),
      ], null, [], [])
      expect(out).toContain('Front 3 1x6 +10kg')
      expect(out).toContain('Front 3 1x6 -20kg assisted')
    })

    it('marks background hangs in the summary context too', () => {
      const out = buildContext([hang(1, 2)], null, [], [], { detail: 'summary' })
      expect(out).toContain('hangboard | LOW-INTENSITY')
      expect(out).toContain('HANGBOARD:')
    })

    it('leaves the hangboard note out when there are no hang sessions', () => {
      const out = buildContext([climb(1)], null, [], [])
      expect(out).not.toContain('HANGBOARD:')
    })
  })

  it('lists active goals with progress and omits achieved ones', () => {
    const goals = [
      { type: 'weight', target: 75, startValue: 85, targetDate: daysAgo(-30), unit: 'kg' },
      { type: 'run', target: 10, startValue: 5, targetDate: daysAgo(-60), unit: 'km', achieved: true },
    ]
    const out = buildContext([gym(2)], null, goals, [{ date: daysAgo(1), weight: 80 }])
    expect(out).toContain('Bodyweight')
    expect(out).toContain('Progress: 50%')
    expect(out).not.toContain('Run:')
  })
})

describe('parseRetryAfter', () => {
  it('reads the seconds out of a Groq 429', () => {
    expect(parseRetryAfter('Please try again in 9.577499999s. Need more tokens?')).toBe(10)
  })

  it('handles whole seconds', () => {
    expect(parseRetryAfter('Please try again in 4s')).toBe(4)
  })

  it('handles minutes and seconds', () => {
    expect(parseRetryAfter('Please try again in 1m20s')).toBe(80)
  })

  it('handles hours, which is what a spent daily allowance says', () => {
    expect(parseRetryAfter('Please try again in 2h13m4.5s')).toBe(2 * 3600 + 13 * 60 + 5)
    expect(parseRetryAfter('Please try again in 1h')).toBe(3600)
  })

  it('returns null when there is no wait time to find', () => {
    expect(parseRetryAfter('Invalid API key')).toBe(null)
    expect(parseRetryAfter('Please try again in a moment')).toBe(null)
    expect(parseRetryAfter('')).toBe(null)
    expect(parseRetryAfter(null)).toBe(null)
  })
})

describe('parseRateLimit', () => {
  it('reads the limit, what is used and what was asked for out of a per-minute 429', () => {
    expect(parseRateLimit(GROQ_429('tokens per minute (TPM)', 8000, 6796, 2946, '11.2s')))
      .toEqual({ scope: 'TPM', limit: 8000, used: 6796, requested: 2946 })
  })

  it('names a daily limit as such', () => {
    expect(parseRateLimit(GROQ_429('tokens per day (TPD)', '200,000', '199,500', 2946, '2h13m4.5s')))
      .toEqual({ scope: 'TPD', limit: 200000, used: 199500, requested: 2946 })
  })

  it('returns null for anything else', () => {
    expect(parseRateLimit('Invalid API Key')).toBe(null)
    expect(parseRateLimit(null)).toBe(null)
  })
})

describe('formatWait', () => {
  it('reads as a wait the reader can plan around', () => {
    expect(formatWait(11)).toBe('11s')
    expect(formatWait(80)).toBe('1m 20s')
    expect(formatWait(120)).toBe('2m')
    expect(formatWait(2 * 3600 + 13 * 60 + 5)).toBe('2h 14m')
    expect(formatWait(0)).toBe('0s')
  })
})

describe('coachErrorMessage', () => {
  it('translates a rate limit into a wait, not an org id', () => {
    const err = new Error('Rate limit reached for model `openai/gpt-oss-120b` in organization `org_01k`')
    err.rateLimited = true
    err.retryAfterSec = 10
    const msg = coachErrorMessage(err, 'Geoff')
    expect(msg).toContain('Geoff')
    expect(msg).toContain('10s')
    expect(msg).not.toContain('org_01k')
  })

  it('still explains the limit when no wait time was given', () => {
    const err = new Error('Rate limit reached')
    err.rateLimited = true
    expect(coachErrorMessage(err, 'Geoff')).toContain('three analyses a minute')
  })

  it("quotes Groq's own arithmetic for a per-minute limit, so a screenshot is a diagnosis", () => {
    const err = new Error(GROQ_429('tokens per minute (TPM)', 8000, 6796, 2946, '11.2s'))
    err.rateLimited   = true
    err.rateLimit     = parseRateLimit(err.message)
    err.retryAfterSec = parseRetryAfter(err.message)
    const msg = coachErrorMessage(err, 'Jonas Ridge')
    expect(msg).toBe('Jonas Ridge is out of breath. That request needs 2,946 tokens and 6,796 of this minute\'s 8,000 are already used. Try again in 12s.')
  })

  it('calls a spent daily allowance what it is, with the wait in hours', () => {
    const err = new Error(GROQ_429('tokens per day (TPD)', 200000, 199500, 2946, '2h13m4.5s'))
    err.rateLimited   = true
    err.rateLimit     = parseRateLimit(err.message)
    err.retryAfterSec = parseRetryAfter(err.message)
    const msg = coachErrorMessage(err, 'Geoff')
    expect(msg).toBe("Geoff has used up today's free AI allowance. Try again in 2h 14m.")
    expect(msg).not.toContain('out of breath')
  })

  it('treats a long wait as a daily limit even when the numbers did not parse', () => {
    const err = new Error('Rate limit reached')
    err.rateLimited   = true
    err.retryAfterSec = 3600
    expect(coachErrorMessage(err, 'Geoff')).toContain("today's free AI allowance")
  })

  it('keeps the underlying message for other failures', () => {
    // Groq named the withdrawn model in its error once, and that message was
    // the only thing that explained why the coach had gone quiet.
    expect(coachErrorMessage(new Error('Invalid API Key'), 'Geoff')).toBe('Coach unavailable — Invalid API Key')
  })

  it('falls back when there is no persona or message', () => {
    expect(coachErrorMessage(null)).toBe('Coach unavailable — Something went wrong')
  })

  it('returns a self-contained sentence, not a fragment to prefix', () => {
    const err = new Error('Rate limit reached')
    err.rateLimited = true
    err.retryAfterSec = 10
    const msg = coachErrorMessage(err, 'Geoff')
    expect(msg.startsWith('Geoff')).toBe(true)
    expect(msg.split('—').length).toBeLessThanOrEqual(2)
  })
})

describe('callGroqWithRetry', () => {
  const persona = getPersona('jonas')
  const rateLimited = (wait) => {
    const err = new Error('Rate limit reached')
    err.rateLimited   = true
    err.retryAfterSec = wait
    return err
  }
  const okResponse = () => Promise.resolve({
    ok: true,
    json: () => Promise.resolve({ choices: [{ message: { content: 'That tracks.' } }] }),
  })
  const limitedResponse = (wait) => Promise.resolve({
    ok: false, status: 429,
    headers: { get: () => null },
    json: () => Promise.resolve({ error: { message: GROQ_429('tokens per minute (TPM)', 8000, 6796, 2946, wait) } }),
  })

  afterEach(() => { vi.unstubAllGlobals() })

  it('waits out a short rate limit and sends the request again', async () => {
    const fetchMock = vi.fn()
      .mockImplementationOnce(() => limitedResponse('11.2s'))
      .mockImplementationOnce(() => okResponse())
    vi.stubGlobal('fetch', fetchMock)
    const waits = [], slept = []
    const reply = await callGroqWithRetry('key', persona, [{ role: 'user', content: 'hi' }], 'ctx', {
      onWait: (s) => waits.push(s),
      sleep:  (ms) => { slept.push(ms); return Promise.resolve() },
    })
    expect(reply).toBe('That tracks.')
    expect(fetchMock).toHaveBeenCalledTimes(2)
    // Groq's figure, rounded up, plus a second of margin.
    expect(waits).toEqual([13])
    expect(slept).toEqual([13000])
  })

  it('gives up after the configured attempts and reports the last limit', async () => {
    const fetchMock = vi.fn(() => limitedResponse('4s'))
    vi.stubGlobal('fetch', fetchMock)
    const waits = []
    await expect(callGroqWithRetry('key', persona, [], 'ctx', {
      onWait: (s) => waits.push(s), sleep: () => Promise.resolve(),
    })).rejects.toMatchObject({ rateLimited: true, retryAfterSec: 4, rateLimit: { used: 6796 } })
    expect(fetchMock).toHaveBeenCalledTimes(RETRY_MAX_ATTEMPTS + 1)
    expect(waits.length).toBe(RETRY_MAX_ATTEMPTS)
  })

  it('does not sit on a daily limit', async () => {
    const fetchMock = vi.fn(() => limitedResponse('2h13m4.5s'))
    vi.stubGlobal('fetch', fetchMock)
    const sleep = vi.fn(() => Promise.resolve())
    await expect(callGroqWithRetry('key', persona, [], 'ctx', { sleep }))
      .rejects.toMatchObject({ rateLimited: true })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(sleep).not.toHaveBeenCalled()
    expect(RETRY_MAX_WAIT_SEC).toBeLessThan(2 * 3600)
  })

  it('asks once more with a bigger budget when the model reasoned itself out of room', async () => {
    const empty = () => Promise.resolve({
      ok: true,
      json: () => Promise.resolve({ choices: [{ finish_reason: 'length', message: { content: '' } }] }),
    })
    const fetchMock = vi.fn()
      .mockImplementationOnce(() => empty())
      .mockImplementationOnce(() => okResponse())
    vi.stubGlobal('fetch', fetchMock)
    const reply = await callGroqWithRetry('key', persona, [], 'ctx', { sleep: () => Promise.resolve() })
    expect(reply).toBe('That tracks.')
    const budgets = fetchMock.mock.calls.map(c => JSON.parse(c[1].body).max_tokens)
    expect(budgets).toEqual([ANALYSIS_MAX_TOKENS, TRUNCATED_MAX_TOKENS])
  })

  it('reports a second empty answer rather than growing again', async () => {
    const empty = () => Promise.resolve({
      ok: true,
      json: () => Promise.resolve({ choices: [{ finish_reason: 'length', message: { content: '' } }] }),
    })
    const fetchMock = vi.fn(() => empty())
    vi.stubGlobal('fetch', fetchMock)
    await expect(callGroqWithRetry('key', persona, [], 'ctx', { sleep: () => Promise.resolve() }))
      .rejects.toMatchObject({ truncated: true })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('passes every other failure straight through', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({
      ok: false, status: 401, headers: { get: () => null },
      json: () => Promise.resolve({ error: { message: 'Invalid API Key' } }),
    })))
    const sleep = vi.fn(() => Promise.resolve())
    await expect(callGroqWithRetry('key', persona, [], 'ctx', { sleep })).rejects.toThrow('Invalid API Key')
    expect(sleep).not.toHaveBeenCalled()
    expect(rateLimited(1).rateLimited).toBe(true)
  })
})

describe('groqBody', () => {
  it('asks gpt-oss for low reasoning effort so the budget goes on the answer', () => {
    const body = groqBody([{ role: 'user', content: 'hi' }], 1400)
    expect(body.model).toBe(GROQ_MODEL)
    expect(body.max_tokens).toBe(1400)
    expect(GROQ_MODEL.startsWith('openai/gpt-oss')).toBe(true)
    expect(body.reasoning_effort).toBe('low')
  })
})

describe('the longer view', () => {
  const T = '2026-12-18'   // a Friday
  const s = (date, type, extra = {}) => ({ date, type, ...extra })
  const boulder = (date) => s(date, 'climb', { climbs: [{ grade: 'V3', outcome: 'sent', discipline: 'boulder' }] })
  const rope    = (date) => s(date, 'climb', { climbs: [{ grade: '6a', outcome: 'sent', discipline: 'toprope' }] })

  it('lists six months oldest first, says empty months out loud and marks this one to date', () => {
    const out = monthlyLines([boulder('2026-12-11'), s('2026-10-03', 'gym'), s('2026-10-04', 'gym'), s('2026-08-01', 'cardio')], T)
    expect(out).toEqual([
      '- 2026-07: nothing logged',
      '- 2026-08: cardio 1',
      '- 2026-09: nothing logged',
      '- 2026-10: gym 2',
      '- 2026-11: nothing logged',
      '- 2026-12 (to date): climb 1',
    ])
  })

  it('wraps the months across a year end', () => {
    expect(monthlyLines([], '2027-02-10', 3)[0]).toBe('- 2026-12: nothing logged')
  })

  it('says when bouldering and rope were last logged, separately', () => {
    const line = lastLoggedLine([boulder('2026-12-18'), rope('2026-11-10'), s('2026-11-08', 'gym')], T)
    expect(line).toBe('LAST LOGGED: bouldering 2026-12-18 (today) · rope 2026-11-10 (38 days ago) · gym 2026-11-08 (40 days ago)')
    expect(lastLoggedLine([], T)).toBeNull()
  })

  it('finds the longest gap, including one still open', () => {
    expect(longestGap([boulder('2026-11-11'), boulder('2026-12-11'), boulder('2026-12-18')], T))
      .toEqual({ days: 30, from: '2026-11-11', to: '2026-12-11' })
    expect(longestGap([boulder('2026-11-01')], T)).toEqual({ days: 47, from: '2026-11-01', to: null })
    expect(longestGap([boulder('2026-12-12'), boulder('2026-12-16')], T)).toBeNull()
  })

  it('reads the weight log a month and three months back', () => {
    const log = [{ date: '2026-12-12', weight: 70 }, { date: '2026-11-10', weight: 71.2 }, { date: '2026-09-01', weight: 72.5 }]
    expect(weightTrendLine(log, T)).toBe('WEIGHT LOG: 70 kg on 2026-12-12 · 71.2 kg on 2026-11-10 · 72.5 kg on 2026-09-01')
    expect(weightTrendLine([{ date: '2026-12-12', weight: 70 }], T)).toContain('(no earlier entry)')
    expect(weightTrendLine([], T)).toBeNull()
  })

  it('totals alcohol by Monday-to-Sunday week, this week to date', () => {
    const drinks = [{ date: '2026-12-14', units: 1.5 }, { date: '2026-12-16', units: 2.5 }, { date: '2026-12-13', units: 2 }, { date: '2026-12-08', units: 1 }]
    const line = alcoholLine(drinks, T, 1)
    expect(line).toContain('w/c 2026-12-07 3 · w/c 2026-12-14 (to date) 4')
    expect(line).toContain('guideline: 14')
  })

  it('names marked off periods, and says so when there are none', () => {
    expect(offPeriodLines([], T)[0]).toMatch(/none marked.*do not guess why/)
    const out = offPeriodLines([
      { kind: 'ill', start: '2026-10-05', end: '2026-10-20', note: 'a cold' },
      { kind: 'injured', start: '2026-12-15', end: null, note: null },
      { kind: 'away', start: '2025-01-01', end: '2025-01-05' },
    ], T)
    expect(out).toEqual([
      'OFF PERIODS (marked by the athlete; they explain gaps and lighter sessions):',
      '- Injured 2026-12-15 to now, still going',
      '- Ill 2026-10-05 to 2026-10-20 — "a cold"',
    ])
  })
})

describe('offPeriodLines — illness detail on the device', () => {
  it('adds what it was, how it hit, and the device note', () => {
    const out = offPeriodLines(
      [{ id: 'a', kind: 'ill', start: '2026-12-12', end: '2026-12-18', note: null },
       { id: 'b', kind: 'injured', start: '2026-12-15', end: null, note: null }],
      '2026-12-19',
      { a: { what: 'flu', hit: 'stopped', note: 'whole house had it' }, b: { what: null, hit: null, note: 'sore wrist' } },
    )
    expect(out.slice(1)).toEqual([
      '- Injured 2026-12-15 to now, still going — "sore wrist"',
      '- Ill 2026-12-12 to 2026-12-18 (Flu / fever; Couldn\'t train) — "whole house had it"',
    ])
  })

  it('without the detail (another device) the line is the kind and dates', () => {
    expect(offPeriodLines([{ id: 'a', kind: 'ill', start: '2026-12-12', end: '2026-12-18', note: null }], '2026-12-19')[1])
      .toBe('- Ill 2026-12-12 to 2026-12-18')
  })
})

describe('buildContext — the longer view in the context', () => {
  const T = '2026-12-18'
  const boulder = (date, notes) => ({ date, type: 'climb', difficulty: 3, notes, climbs: [{ grade: 'V3', outcome: 'sent', discipline: 'boulder' }] })
  const gymOn = (date) => ({ date, type: 'gym', difficulty: 3, exercises: [] })
  // A busy October, nothing for a month, back twice — the shape that exposed the 30-day window.
  const log = [gymOn('2026-10-20'), boulder('2026-10-28'), boulder('2026-11-10'), boulder('2026-12-11', 'Felt rough.'), boulder('2026-12-18')]
  const opts = { today: T, drinkLog: [{ date: '2026-12-16', units: 2 }], offPeriods: [{ kind: 'ill', start: '2026-11-12', end: '2026-12-10', note: 'a cold' }] }

  it('opens with today and shows the months, the gap and why', () => {
    const out = buildContext(log, null, [], [{ date: '2026-12-12', weight: 70 }], opts)
    expect(out.startsWith('TODAY: 2026-12-18')).toBe(true)
    expect(out).toContain('- 2026-11: climb 1')
    expect(out).toContain('LONGEST GAP IN THE LAST 90 DAYS: 31 days between sessions, 2026-11-10 to 2026-12-11')
    expect(out).toContain('- Ill 2026-11-12 to 2026-12-10 — "a cold"')
    expect(out).toContain('WEIGHT LOG: 70 kg on 2026-12-12')
    expect(out).toContain('ALCOHOL')
  })

  it('calls a thin log thin and drops the average rest it cannot support', () => {
    const out = buildContext(log, null, [], [], opts)
    expect(out).toContain('THIN LOG: only 2 training sessions in the last 30 days')
    expect(out).not.toContain('Avg rest')
    expect(THIN_LOG_SESSIONS).toBe(4)
  })

  it('still gives the longer view when the last 30 days are empty', () => {
    const out = buildContext([boulder('2026-10-28')], null, [], [], opts)
    expect(out).toContain('No sessions in the last 30 days')
    expect(out).toContain('LAST LOGGED: bouldering 2026-10-28 (51 days ago)')
    expect(out).toContain('- Ill 2026-11-12')
  })

  it('gives the tip the short version: no monthly table', () => {
    const out = buildContext(log, null, [], [], Object.assign({ detail: 'summary' }, opts))
    expect(out).not.toContain('LONGER VIEW')
    expect(out).toContain('LAST LOGGED')
    expect(out).toContain('OFF PERIODS')
  })

  it('leaves alcohol out when no drink log is passed', () => {
    expect(buildContext(log, null, [], [], { today: T })).not.toContain('ALCOHOL')
  })
})

describe('coachSystemPrompt', () => {
  it('asks for the voice once, without shouting, and carries the log-reading rules', () => {
    const p = coachSystemPrompt(getPersona('chad'), 'CTX')
    expect(p).not.toMatch(/IMPORTANT|MUST|under any circumstances/)
    expect(p).toContain(READING_THE_LOG)
    expect(p).toContain('A gap is a gap')
    expect(p.endsWith('CTX')).toBe(true)
  })
})

describe('coachConfig', () => {
  it('defaults to Groq with the Groq key', () => {
    expect(coachConfig({ groqKey: 'gsk_a', coachKeyState: { groq: 'ok' } })).toMatchObject({ provider: 'groq', key: 'gsk_a', model: GROQ_MODEL })
    expect(coachConfig(undefined).provider).toBe('groq')
  })

  it('uses the Claude key and model once Claude is chosen', () => {
    const c = coachConfig({ groqKey: 'gsk_a', claudeKey: 'sk-ant-b', coachProvider: 'claude', claudeModel: 'claude-sonnet-5-5', coachKeyState: { claude: 'ok' } })
    expect(c).toMatchObject({ provider: 'claude', key: 'sk-ant-b', model: 'claude-sonnet-5-5' })
  })

  // BTL-B183: everything AI shows on `key`.
  it('has no key until the provider has accepted it, and none once it is refused', () => {
    ;[undefined, { groq: '' }, { groq: 'bad' }, { claude: 'ok' }].forEach(state => {
      const c = coachConfig({ groqKey: 'gsk_a', coachKeyState: state })
      expect(c.key).toBe('')
      expect(c.savedKey).toBe('gsk_a')
    })
  })

  it('only a 401 refuses a key; no signal or an outage settles nothing', () => {
    expect(keyVerdict(401)).toBe('bad')
    expect([200, 404, 429].map(keyVerdict)).toEqual(['ok', 'ok', 'ok'])
    expect([undefined, 400, 403, 500, 529].map(keyVerdict).every(v => v === 'unknown')).toBe(true)
  })

  it('has no key when Claude is chosen without one — the Groq key is not borrowed', () => {
    expect(coachConfig({ groqKey: 'gsk_a', coachProvider: 'claude' }).key).toBe('')
  })

  it('falls back to the default model for an unknown or missing id', () => {
    expect(coachConfig({ coachProvider: 'claude', claudeKey: 'k', claudeModel: 'claude-sonnet-3-7' }).model).toBe(CLAUDE_DEFAULT_MODEL)
    expect(coachConfig({ coachProvider: 'claude', claudeKey: 'k' }).model).toBe(CLAUDE_DEFAULT_MODEL)
  })

  it('labels the model for the Coach page', () => {
    expect(coachModelLabel({ provider: 'claude', model: 'claude-opus-5-5' })).toBe('Claude Opus 5.5')
    expect(coachModelLabel({ provider: 'groq', model: GROQ_MODEL })).toContain('Groq')
  })
})

describe('claudeBody', () => {
  const persona = getPersona('marina')
  const msgs = [{ role: 'user', content: 'Analyse' }]

  it('sends the same system prompt Groq gets, and no sampling parameters', () => {
    const body = claudeBody('claude-opus-5-5', persona, msgs, 'CTX')
    expect(body.system).toBe(coachSystemPrompt(persona, 'CTX'))
    expect(body.messages).toEqual(msgs)
    expect(body.temperature).toBeUndefined()
    expect(body.thinking).toBeUndefined()
  })

  it('asks for the analysis as JSON against the schema, at medium effort', () => {
    const body = claudeBody('claude-opus-5-5', persona, msgs, 'CTX', { kind: 'analysis' })
    expect(body.output_config.effort).toBe('medium')
    expect(body.output_config.format).toEqual({ type: 'json_schema', schema: ANALYSIS_SCHEMA })
    expect(body.max_tokens).toBeGreaterThanOrEqual(8000)
  })

  it('keeps the tip plain text, low effort, small budget', () => {
    const body = claudeBody('claude-opus-5-5', persona, msgs, 'CTX', { kind: 'tip' })
    expect(body.output_config).toEqual({ effort: 'low' })
    expect(body.max_tokens).toBeLessThan(claudeBody('claude-opus-5-5', persona, msgs, 'CTX').max_tokens)
  })

  it('turns on the refusal fallback for Opus and Sonnet, not Haiku', () => {
    expect(claudeBody('claude-opus-5-5', persona, msgs, '').fallbacks).toBe('default')
    expect(claudeBody('claude-sonnet-5-5', persona, msgs, '').betas).toEqual(['server-side-fallback-2026-07-01'])
    const haiku = claudeBody('claude-haiku-5-5', persona, msgs, '')
    expect(haiku.fallbacks).toBeUndefined()
    expect(haiku.betas).toBeUndefined()
  })

  it('offers only exact model ids, with no date suffix', () => {
    CLAUDE_MODELS.forEach(m => {
      expect(m.id).toMatch(/^claude-(opus|sonnet|haiku)-\d-\d$/)
      expect(isClaudeModel(m.id)).toBe(true)
    })
  })
})

describe('ANALYSIS_SCHEMA', () => {
  it('requires every field, so a null flag is sent as null rather than left out', () => {
    expect(ANALYSIS_SCHEMA.required).toEqual(['summary', 'recovery', 'pyramid', 'plateau', 'actions'])
    expect(ANALYSIS_SCHEMA.additionalProperties).toBe(false)
    expect(ANALYSIS_SCHEMA.properties.actions.items.additionalProperties).toBe(false)
  })

  it('produces something parseAnalysis reads', () => {
    const json = JSON.stringify({ summary: 's', recovery: null, pyramid: 'p', plateau: null, actions: [{ what: 'w', why: 'y', type: 'recovery' }] })
    expect(parseAnalysis(json).actions[0].type).toBe('recovery')
  })
})

describe('claudeText', () => {
  it('joins the text blocks and ignores thinking and fallback blocks', () => {
    const res = { stop_reason: 'end_turn', content: [
      { type: 'thinking', thinking: '' }, { type: 'fallback' }, { type: 'text', text: ' Hello ' }, { type: 'text', text: 'there' },
    ] }
    expect(claudeText(res)).toBe('Hello there')
  })

  it('reports a refusal instead of reading content', () => {
    expect(() => claudeText({ stop_reason: 'refusal', content: [{ type: 'text', text: '{' }] })).toThrow(/declined/)
  })

  it('marks an empty answer cut off by max_tokens as truncated', () => {
    let err
    try { claudeText({ stop_reason: 'max_tokens', content: [{ type: 'thinking', thinking: '' }] }) } catch (e) { err = e }
    expect(err.truncated).toBe(true)
    expect(coachErrorMessage(err, 'Geoff')).toContain('ran out of room')
  })
})

describe('claudeErrorText', () => {
  it("prefers Anthropic's own sentence over the SDK's status line", () => {
    const err = { message: '400 {"type":"error"}', error: { type: 'error', error: { type: 'invalid_request_error', message: 'Your credit balance is too low' } } }
    expect(claudeErrorText(err)).toBe('Your credit balance is too low')
    expect(claudeErrorText({ message: 'Network down' })).toBe('Network down')
  })
})

describe('token budgets', () => {
  it('keeps both analysis budgets inside one free-tier minute with the prompt', () => {
    // ~1,550 tokens of prompt measured on 2026-09-10, twice, plus both reservations.
    expect(2 * 1550 + ANALYSIS_MAX_TOKENS + TRUNCATED_MAX_TOKENS).toBeLessThan(8000)
  })

  it('gives the tip a far smaller reservation than the analysis', () => {
    // The pre-flight rate-limit check bills the reservation whether or not the
    // model uses it, so this gap is the whole point of the change.
    expect(TIP_MAX_TOKENS).toBeLessThan(ANALYSIS_MAX_TOKENS / 3)
  })

  it('leaves gpt-oss room to reason before it answers', () => {
    expect(TIP_MAX_TOKENS).toBeGreaterThanOrEqual(300)
  })
})

describe('getPersona', () => {
  it('resolves known keys', () => {
    expect(getPersona('geoff').name).toBe('Geoff')
  })

  it('falls back to Jonas for unknown or missing keys', () => {
    expect(getPersona('nobody').name).toBe('Jonas Ridge')
    expect(getPersona(undefined).name).toBe('Jonas Ridge')
  })
})

describe('parseAnalysis', () => {
  it('parses clean JSON', () => {
    expect(parseAnalysis('{"summary":"ok"}')).toEqual({ summary: 'ok' })
  })

  it('digs JSON out of surrounding prose', () => {
    expect(parseAnalysis('Here you go:\n{"summary":"ok"}\nCheers')).toEqual({ summary: 'ok' })
  })

  it('repairs trailing commas and unquoted keys', () => {
    expect(parseAnalysis('{summary: "ok",}')).toEqual({ summary: 'ok' })
  })

  it('returns null when there is no JSON at all', () => {
    expect(parseAnalysis('no json here')).toBe(null)
  })
})

describe('the dashboard tip', () => {
  it('keeps only the redraft when the model counts its words out loud', () => {
    // Verbatim from the Dashboard, 2026-12-20.
    const raw = 'Two bouldering sessions this month, both at effort 3/5, and the flu explains the gap; V5 needs consistency, so the next block should be steady, not heroic. ' +
      "Count check: that's about 29 words, over the limit. Shorter version: Your two December sessions were both 3/5 and clean; build from here steadily, since V5 wants repeated volume, not one heroic push."
    expect(cleanTip(raw)).toBe('Your two December sessions were both 3/5 and clean; build from here steadily, since V5 wants repeated volume, not one heroic push.')
  })

  it('takes the last of several drafts', () => {
    expect(cleanTip('Long one here. Revised: Middle one. Final answer: Rest well this week.')).toBe('Rest well this week.')
  })

  it('drops a word count and wrapping quotes', () => {
    expect(cleanTip('"Three hang sessions in a row — give the fingers a day." (12 words)')).toBe('Three hang sessions in a row — give the fingers a day.')
    expect(cleanTip('Three hang sessions in a row. That is 6 words.')).toBe('Three hang sessions in a row.')
  })

  it('leaves an ordinary tip alone', () => {
    const t = "Final sets on the 20mm edge looked strong — keep that version of the session: short, sharp, done."
    expect(cleanTip(t)).toBe(t)
    expect(cleanTip('  Back on the wall after the flu: keep it easy this week.  ')).toBe('Back on the wall after the flu: keep it easy this week.')
    expect(cleanTip('')).toBe('')
  })

  it('asks for the sentence alone, with no number to count against', () => {
    const p = tipPrompt(getPersona('jonas'))
    expect(p).toContain('Jonas Ridge')
    expect(p).toMatch(/no word count/)
    expect(p).not.toMatch(/\d+ words/)
  })
})

describe('the coach on one session', () => {
  const session = { date: '2026-12-18', location: 'Flashpoint', difficulty: 3, notes: 'Low psyche', climbs: [{ grade: 'V4', discipline: 'boulder', outcome: 'flashed', attempts: 1 }] }
  const recap = { summary: '1 climb · 1 sent · Best V4', lines: [{ kind: 'grade', text: 'First V4 flash logged since 30 October' }] }

  it('sends the note, the feel and the facts already shown', () => {
    const p = sessionPrompt(getPersona('jonas'), 'groq', session, recap, ['BREAK: back from being ill'], [])
    ;['Low psyche', 'Hard (3/5)', 'Flashpoint', 'First V4 flash logged since 30 October', 'BREAK: back from being ill', 'Warm up first', 'nothing scheduled', 'ONLY valid JSON'].forEach(s => expect(p).toContain(s))
    const claude = sessionPrompt(getPersona('geoff'), 'claude', session, recap, [], ['2026-12-24: Max Hangs'])
    expect(claude).toContain('2026-12-24: Max Hangs')
    expect(claude).not.toContain('ONLY valid JSON')
  })

  it('holds Claude to the session shape', () => {
    const body = claudeBody('claude-opus-5-5', getPersona('jonas'), [{ role: 'user', content: 'x' }], 'ctx', { kind: 'session' })
    expect(body.output_config.format.schema).toBe(SESSION_SCHEMA)
  })

  it('reads the answer, and refuses one with nothing in it', () => {
    expect(parseSessionAnswer('{"comment":" Good. ","next":null}')).toEqual({ comment: 'Good.', next: null })
    expect(parseSessionAnswer('Sure! {"comment":"A","next":"B"}')).toEqual({ comment: 'A', next: 'B' })
    expect(parseSessionAnswer('{"comment":"A","next":"null"}').next).toBe(null)
    expect(parseSessionAnswer('no')).toBe(null)
    expect(parseSessionAnswer('{"next":"B"}')).toBe(null)
  })
})
