import { useState, useEffect, useRef } from 'react'
import { Loader2, Activity, AlertTriangle, Target, Zap } from 'lucide-react'
import useCoachKey from '../hooks/useCoachKey'
import { useData } from '../App'
import useSessions from '../hooks/useSessions'
import useProfile from '../hooks/useProfile'
import Storage from '../lib/storage'
import {
  PERSONA_KEYS, getPersona, buildContext, askCoach, coachConfig, coachModelLabel, providerName,
  parseAnalysis, coachErrorMessage, formatWait,
} from '../lib/coach'

var barlow = { fontFamily: "'Barlow Condensed', sans-serif" }
var labelCls = 'text-[12px] font-bold text-[#6b7189] uppercase tracking-wide'

// ---------------------------------------------------------------------------
// Analysis prompt
// ---------------------------------------------------------------------------

function buildAnalysisPrompt(personaName, provider) {
  var lines = [
    'Analyse my training log and fill in the analysis below, every text field in ' + personaName + '\'s voice.',
    '',
    '{',
    '  "summary": "3-4 sentences. Where I am now and how I got here (use the longer view), the single most important finding, and one specific observation.",',
    '  "recovery": "1 sentence on rest, effort, illness or injury, or alcohol where it bears on recovery. null if there is nothing worth saying.",',
    '  "pyramid": "1 sentence on the grades I am sending and where the next grade is. null if no climbing data.",',
    '  "plateau": "1 sentence only if grades have genuinely stalled while training continued. A break (illness, injury, time away) is not a plateau. null otherwise.",',
    '  "actions": [',
    '    {"what": "action title, max 7 words", "why": "2 sentences — a specific prescription that follows from the log", "type": "performance|recovery|hangboard|structure|health"}',
    '  ]',
    '}',
    'Include 2-4 actions, each distinct and specific to this log. No generic advice.',
  ]
  // Claude's answer is held to a schema (lib/coach.js ANALYSIS_SCHEMA); Groq's
  // is not, so it still needs telling.
  if (provider !== 'claude') {
    lines.push('Respond with ONLY valid JSON in that shape — no markdown, no text before or after, no trailing commas, quotes inside strings escaped.')
  }
  return lines.join('\n')
}

// ---------------------------------------------------------------------------
// Analysis result cards
// ---------------------------------------------------------------------------

var FLAG_META = {
  recovery: { icon: Activity,      label: 'Recovery', riskColor: '#d94f6b', okColor: '#2a9d5c' },
  pyramid:  { icon: Target,        label: 'Projecting', color: '#4f7ef8' },
  plateau:  { icon: AlertTriangle, label: 'Plateau',  color: '#d97706' },
}

function FlagCard({ type, text }) {
  if (!text || text === 'null') return null
  var meta = FLAG_META[type]
  if (!meta) return null
  var isRisk = type === 'recovery' && /risk|flag|warning|overtrain|injur/i.test(text)
  var color = type === 'recovery' ? (isRisk ? meta.riskColor : meta.okColor) : meta.color
  var Icon = meta.icon
  return (
    <div className="flex items-start gap-2.5 px-3 py-2.5 rounded-xl border" style={{ borderColor: color + '30', background: color + '08' }}>
      <Icon size={14} style={{ color: color, marginTop: '2px' }} className="shrink-0" />
      <div>
        <span className="text-[12px] font-bold uppercase tracking-wide mr-1.5" style={{ ...barlow, color: color }}>{meta.label}</span>
        <span className="text-xs text-[#1a1d2e] leading-relaxed">{text}</span>
      </div>
    </div>
  )
}

var ACTION_COLOR = {
  recovery: '#d94f6b', hangboard: '#8b5cf6', performance: '#4f7ef8', structure: '#2a9d5c', health: '#2a9d5c',
}

function ActionCard({ action }) {
  var color = ACTION_COLOR[action.type] || '#7a8299'
  return (
    <div className="rounded-xl border-l-[3px] bg-[#f8f9fc] px-3 py-2.5" style={{ borderLeftColor: color }}>
      <div className="flex items-center gap-2 mb-1">
        <span className="text-[11px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded" style={{ ...barlow, background: color + '15', color: color }}>
          {action.type || 'exercise'}
        </span>
        <span className="text-sm font-bold text-[#1a1d2e] leading-tight" style={barlow}>{action.what}</span>
      </div>
      <p className="text-xs text-[#6b7189] leading-relaxed">{action.why}</p>
    </div>
  )
}

function AnalysisResult({ analysis }) {
  if (!analysis) return null
  return (
    <div className="flex flex-col gap-3 px-4 py-4">
      {analysis.summary && (
        <p className="text-sm text-[#1a1d2e] leading-relaxed">{analysis.summary}</p>
      )}
      {(analysis.recovery || analysis.pyramid || analysis.plateau) && (
        <div className="flex flex-col gap-2">
          <FlagCard type="recovery" text={analysis.recovery} />
          <FlagCard type="pyramid"  text={analysis.pyramid} />
          <FlagCard type="plateau"  text={analysis.plateau} />
        </div>
      )}
      {analysis.actions && analysis.actions.length > 0 && (
        <div>
          <p className="text-[12px] font-bold text-[#3d4258] uppercase tracking-widest mb-2" style={barlow}>Focus areas</p>
          <div className="flex flex-col gap-2">
            {analysis.actions.map(function (a, i) { return <ActionCard key={i} action={a} /> })}
          </div>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Coach page — analyse only
// ---------------------------------------------------------------------------

export default function Coach() {
  var { data }     = useData()
  var { sessions } = useSessions()
  var { profile, saveProfile } = useProfile()

  var [personaKey, setPersonaKey] = useState(function () {
    return localStorage.getItem('il_ai_persona') || 'jonas'
  })
  // One analysis per persona, kept while the page is mounted. Switching
  // persona used to throw the analysis away, so trying two coaches meant two
  // full requests and a third was the rate limit.
  var [analyses,   setAnalyses]   = useState({})
  var [goals,      setGoals]      = useState('')
  var [loading,    setLoading]    = useState(false)
  var [error,      setError]      = useState(null)
  // Seconds until the coach can be asked again: counting down while a
  // rate-limited request waits to retry, and after a final refusal so the
  // button cannot be tapped into a fresh 429 before the budget has cleared.
  var [waitSec,    setWaitSec]    = useState(0)
  var [retrying,   setRetrying]   = useState(false)
  var waitUntil = useRef(0)

  var persona  = getPersona(personaKey)
  var { config, refuseKey } = useCoachKey()
  var apiKey   = config.key
  var analysis = analyses[personaKey] || null

  useEffect(function () {
    setGoals(profile && profile.goals ? profile.goals : '')
  }, [profile])

  useEffect(function () {
    if (waitSec <= 0) return undefined
    var id = setInterval(function () {
      var left = Math.ceil((waitUntil.current - Date.now()) / 1000)
      setWaitSec(left > 0 ? left : 0)
    }, 250)
    return function () { clearInterval(id) }
  }, [waitSec > 0]) // eslint-disable-line react-hooks/exhaustive-deps

  function startWait(sec) {
    waitUntil.current = Date.now() + sec * 1000
    setWaitSec(sec)
  }

  function saveGoals() {
    saveProfile({ goals: goals })
  }

  function selectPersona(key) {
    setPersonaKey(key)
    localStorage.setItem('il_ai_persona', key)
    setError(null)
  }

  function runAnalysis() {
    if (loading || waitSec > 0) return
    setLoading(true)
    setRetrying(false)
    setError(null)
    setAnalyses(function (prev) { var next = Object.assign({}, prev); delete next[personaKey]; return next })

    // Re-read the coach settings fresh in case the data context is stale
    var fresh = coachConfig(Storage.loadCoachAI())
    if (!fresh.key) fresh = config
    var context = buildContext(sessions, profile, data.goals, data.weightLog, {
      routines: data.routines, drinkLog: data.drinkLog, offPeriods: data.offPeriods, offPeriodDetails: data.offPeriodDetails,
    })
    var prompt  = buildAnalysisPrompt(persona.name, fresh.provider)
    var key     = personaKey

    askCoach(fresh, persona, [{ role: 'user', content: prompt }], context, {
      kind: 'analysis',
      onWait: function (sec) { setRetrying(true); startWait(sec) },
    })
      .then(function (text) {
        var parsed = parseAnalysis(text)
        if (!parsed) {
          setError('AI response was malformed — try again, it usually works second time')
          return
        }
        setAnalyses(function (prev) { var next = Object.assign({}, prev); next[key] = parsed; return next })
      })
      .catch(function (err) {
        refuseKey(err)
        setError(coachErrorMessage(err, persona.name))
        if (err && err.rateLimited && err.retryAfterSec) startWait(err.retryAfterSec + 1)
      })
      .finally(function () { setLoading(false); setRetrying(false) })
  }

  // No API key
  if (!apiKey) {
    return (
      <div className="flex flex-col items-center justify-center px-8 text-center gap-3 pt-20">
        <p className="text-base font-bold text-[#1a1d2e]" style={barlow}>AI Coach</p>
        <p className="text-sm text-[#6b7189] max-w-xs">
          {config.keyState === 'bad'
            ? providerName(config.provider) + ' did not accept your key. Put a working one in Settings (cog icon, top right).'
            : config.savedKey
              ? 'Checking your key. This needs a connection.'
              : 'Enable AI features in Settings (cog icon, top right) to get personalised training analysis.'}
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">

      {/* Persona picker */}
      <div className="flex gap-2 px-4 py-2 overflow-x-auto shrink-0 border-b border-[#e5e7ef]" style={{ scrollbarWidth: 'none' }}>
        {PERSONA_KEYS.map(function (key) {
          var p = getPersona(key)
          var active = personaKey === key
          return (
            <button
              key={key}
              onClick={function () { selectPersona(key) }}
              className="shrink-0 px-3 py-1.5 rounded-xl border-2 transition-colors"
              style={active
                ? { borderColor: p.color, background: p.color + '10' }
                : { borderColor: '#e5e7ef', background: '#fff' }
              }
            >
              <span className="text-[12px] font-bold text-[#1a1d2e]" style={barlow}>{p.name}</span>
            </button>
          )
        })}
      </div>

      {/* Persona description */}
      <div className="px-4 py-1.5 border-b border-[#e5e7ef] shrink-0">
        <p className="text-[12px] text-[#6b7189] leading-relaxed">
          <span className="font-bold" style={{ ...barlow, color: persona.color }}>{persona.name}</span>
          {' — '}{persona.desc}
        </p>
      </div>

      {/* Goals field */}
      <div className="px-4 py-2 border-b border-[#e5e7ef] shrink-0">
        <p className={labelCls + ' mb-1'} style={barlow}>What are you working towards?</p>
        <input
          className="w-full px-2.5 py-1.5 rounded-lg border border-[#e5e7ef] text-xs text-[#1a1d2e] bg-[#f8f9fc] placeholder:text-[#bbbcc8] focus:outline-none focus:border-[#c0622a] transition-colors"
          value={goals}
          onChange={function (e) { setGoals(e.target.value) }}
          onBlur={function () { if (goals !== (profile && profile.goals || '')) saveGoals() }}
          placeholder="e.g. Send V6 by summer, improve lead endurance, train 3x per week…"
        />
        <p className="text-[11px] text-[#7a8299] mt-0.5">Your coach uses this to tailor advice to your specific goals</p>
      </div>

      {/* Analyse button — always at top */}
      <div className="px-4 py-3 border-b border-[#e5e7ef] shrink-0">
        <button
          onClick={runAnalysis}
          disabled={loading || waitSec > 0 || sessions.length === 0}
          className="w-full py-2.5 rounded-xl text-white font-bold text-sm transition-transform active:scale-95 flex items-center justify-center gap-2 disabled:bg-[#f1f2f6]! disabled:text-[#9aa0b4]!"
          style={{ background: loading || waitSec > 0 ? '#7a8299' : sessions.length > 0 ? persona.color : '#bbbcc8', ...barlow }}
        >
          {loading ? (
            <>
              <Loader2 size={16} className="animate-spin" />
              {retrying && waitSec > 0
                ? persona.name + ' is catching breath, retrying in ' + formatWait(waitSec)
                : persona.name + ' is analysing…'}
            </>
          ) : waitSec > 0 ? (
            <>
              <Zap size={16} />
              {'Try again in ' + formatWait(waitSec)}
            </>
          ) : (
            <>
              <Zap size={16} />
              {analysis ? 'Re-analyse' : 'Analyse my training'}
            </>
          )}
        </button>
        {sessions.length === 0 && !loading && (
          <p className="text-[12px] text-[#7a8299] text-center mt-1">Log some sessions first</p>
        )}
        {sessions.length > 0 && (
          <p className="text-[11px] text-[#7a8299] text-center mt-1">{coachModelLabel(config)} · change it in Settings</p>
        )}
      </div>

      {/* Analysis results */}
      <div className="flex-1 overflow-y-auto">
        {!analysis && !loading && !error && (
          <div className="flex flex-col items-center justify-center px-8 text-center gap-3 pt-12">
            <p className="text-xs text-[#6b7189] max-w-xs">
              {persona.name} analyses your last 30 days of training and gives structured, personalised feedback.
            </p>
          </div>
        )}

        {error && (
          <div className="px-4 pt-8 text-center">
            <p className="text-xs text-[#ef4444]">{error}</p>
          </div>
        )}

        <AnalysisResult analysis={analysis} />
      </div>
    </div>
  )
}
