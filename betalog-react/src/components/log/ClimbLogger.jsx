import { useState, useEffect, useMemo, useRef } from 'react'
import { ChevronDown, Minus, Plus, Trash2 } from 'lucide-react'
import useSessions from '../../hooks/useSessions'
import VenuePicker from './VenuePicker'
import { uuid, now } from '../../lib/storage'
import { climbSessionFields, climbSummaryLine } from '../../lib/sessions'
import { gradeWindow, gradeLadder } from '../../lib/gradeWindow'
import { gradeLevel, gradeColor, LEVEL_COLOR, climbGradeSystem } from '../../lib/stats'
import { scrollToTop } from '../../lib/utils'
import { SessionFeel, SessionDateRow } from './SessionFooter'
import { FEEL_NEEDED as FEEL_TO_SAVE, saveLabel } from '../../lib/sessionFeel'
import { localToday } from '../../lib/dates'

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const DISCIPLINES = [
  { value: 'boulder', label: 'Boulder',  gradeSystem: 'v',      accent: '#c0622a' },
  { value: 'lead',    label: 'Lead',     gradeSystem: 'french', accent: '#4f7ef8' },
  { value: 'toprope', label: 'Top Rope', gradeSystem: 'french', accent: '#2a9d5c' },
]

// Four outcomes, each meaning one thing. Repeat replaced Project on 2026-10-09
// (Ben: "I did a V4 then did it again … cos I had the moves dialled it felt
// easier"): a clean ascent of a problem already sent, so it counts as a climb
// but never as a new send. Project meant the same as Attempt for every reading.
const OUTCOMES = [
  { value: 'flashed', label: 'Flash',   fill: '#2a9d5c' },
  { value: 'sent',    label: 'Send',    fill: '#4f7ef8' },
  { value: 'repeat',  label: 'Repeat',  fill: '#7b93d9' },
  { value: 'attempt', label: 'Attempt', fill: '#7a8299' },
]


const DEFAULT_ACCENT = '#c0622a'

const condensed = { fontFamily: "'Barlow Condensed', sans-serif" }

// The outcome buttons stay live after a climb is logged, so a bounced thumb
// would log it twice. A second tap this soon after the first is ignored.
const DOUBLE_TAP_MS = 400

// Climbs shown while logging; the rest are behind *Show all*, so Done stays
// where it was however long the session gets.
const RECENT_CLIMBS = 3

function outcomeLabel(value) {
  var o = OUTCOMES.find(function (x) { return x.value === value })
  return o ? o.label : value
}

const FEEL_NEEDED = 'Pick a session feel to finish — your climbs are saved'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function deriveSessionDiscipline(climbs) {
  if (!climbs.length) return null
  var first  = climbs[0].discipline
  var allSame = climbs.every(function (c) { return c.discipline === first })
  return allSame ? first : null
}

// Seeds for edit mode. Storage keeps climbs oldest-first; the form shows them
// newest-first, the way they appear while logging.
function seedClimbs(session) {
  return session ? (session.climbs || []).slice().reverse() : []
}

// The discipline of the most recent climb, so the grade chips are ready for
// the next one without a tap. A session with no climbs starts unselected.
function seedDiscipline(session) {
  var climbs = seedClimbs(session)
  return climbs.length ? climbs[0].discipline : null
}

function seedLocation(session) {
  if (!session) return ''
  if (session.location) return session.location
  var withLoc = (session.climbs || []).filter(function (c) { return c && c.location })
  return withLoc.length ? withLoc[0].location : ''
}

// The registry venue a session is linked to, for the picker: the id and the
// name as the session shows it. Sessions from before the registry have none.
function seedVenue(session) {
  if (!session || !session.venueId) return null
  return { id: session.venueId, name: seedLocation(session) }
}

// ---------------------------------------------------------------------------
// ClimbLogger
// ---------------------------------------------------------------------------

/**
 * Inline climb-session logger.
 * The discipline and the grade both stay picked between climbs, so another go
 * at the same grade is one tap (BTL-B181). What covers a wrong one: *Undo*
 * beside the last climb, and tapping any climb in the list to change it. Only
 * the grades around the climber's own are offered until *All* is tapped
 * (`lib/gradeWindow.js`), and the list shows the last three.
 *
 * With `initialSession` it is the same form seeded from an existing session:
 * the climbs already logged, the discipline of the last one picked, the feel,
 * location, notes and date filled in, and the button says Update. One form
 * for both, so editing a session looks exactly like logging one (2026-09-13,
 * Ben: "can the edit widget be the same as the entering / logging mode?").
 *
 * `onClimbCount` hears how many climbs the form holds, so the Log page can
 * take its *Continue today's session* card away once a new session has
 * started (BTL-B75).
 *
 * `live` (the Log page, BTL-B76): the session is written on the first climb
 * and on every change after — climbs, feel, venue, notes, date — so nothing
 * sits unsaved, and removing the last climb deletes it. The button is *Done*:
 * it stamps `endedAt`, which stops the session being offered to continue.
 * Without `live` (History's edit sheet) the form is change-then-commit as
 * before, and closing the sheet still cancels.
 *
 * @param {{
 *   onSaved: (sessionId?: string) => void,  *Done* passes the session, for its recap
 *   initialSession?: import('../../lib/types').Session | null,
 *   onClimbCount?: (n: number) => void,
 *   live?: boolean,
 *   askFeel?: boolean,
 *   defaultDiscipline?: string|null,  the discipline of the last climb session, so the chips are ready
 * }} props
 */
export default function ClimbLogger({ onSaved, initialSession, onClimbCount, live, askFeel, defaultDiscipline }) {
  const { sessions, addSession, updateSession, deleteSession } = useSessions()
  var editing = !!initialSession

  // A session dated today is being logged, or edited, from where it happened
  // — near enough that the phone's position says which wall. The picker may
  // ask for a fix on open then; an edit of an older session was somewhere
  // else, so it waits for the pin.
  var today = localToday()
  var sameDayEdit = editing && initialSession.date === today

  const [climbs,     setClimbs]     = useState(function () { return seedClimbs(initialSession) })
  // A fresh logger opens on the discipline climbed last time (2026-10-11): it
  // used to start unselected, one tap every session for the same answer.
  const [discipline, setDiscipline] = useState(function () { return seedDiscipline(initialSession) || defaultDiscipline || null })
  const [grade,      setGrade]      = useState(null)
  const [allGrades,  setAllGrades]  = useState(false)
  // Editing an old session shows every climb; logging shows the last few.
  const [showAll,    setShowAll]    = useState(!live)
  const [openId,     setOpenId]     = useState(null)   // the climb being changed
  const [confirmLast, setConfirmLast] = useState(false)
  const [undo,       setUndo]       = useState(null)   // { text, climbs } — the list before the last tap
  var lastTap = useRef(0)
  const [difficulty, setDifficulty] = useState(function () { return initialSession ? (initialSession.difficulty || null) : null })
  const [notes,      setNotes]      = useState(function () { return initialSession ? (initialSession.notes || '') : '' })
  const [location,   setLocation]   = useState(function () { return seedLocation(initialSession) })
  const [venue,      setVenue]      = useState(function () { return seedVenue(initialSession) })
  const [date,       setDate]       = useState(function () {
    return (initialSession && initialSession.date) || localToday()
  })
  const [error,      setError]      = useState(function () {
    return askFeel && !(initialSession && initialSession.difficulty) ? FEEL_NEEDED : null
  })

  // Live saving. `savedId` is the session this form writes to — the one being
  // continued, or the one minted on the first climb. `written` is the last
  // fields written, so an unchanged form (a re-render, the first run for a
  // continued session) writes nothing and does not bump `updatedAt`.
  var savedId = useRef(live && initialSession ? initialSession.id : null)
  var written = useRef(null)

  useEffect(function () {
    if (onClimbCount) onClimbCount(climbs.length)
  }, [climbs.length, onClimbCount])

  var discMeta = discipline ? DISCIPLINES.find(function (d) { return d.value === discipline }) : null
  var accent   = discMeta ? discMeta.accent : DEFAULT_ACCENT

  // The chips: the climber's own stretch of the ladder, plus any grade already
  // used in this session, or the whole ladder once *All* is tapped.
  var nearGrades = useMemo(function () {
    return discipline ? gradeWindow(sessions, discipline) : []
  }, [sessions, discipline])
  var gradeChips = !discipline ? [] : gradeLadder(discipline).filter(function (g) {
    return allGrades || g === grade || nearGrades.indexOf(g) !== -1 ||
      climbs.some(function (c) { return c.grade === g && c.gradeSystem === discMeta.gradeSystem })
  })

  // One effect reads the whole form and writes it, so a climb tapped while a
  // note is being typed can never be overwritten by an older copy of the form.
  useEffect(function () {
    if (!live) return
    var fields = climbSessionFields({ climbs: climbs, difficulty: difficulty, notes: notes, location: location, venueId: venue ? venue.id : null, date: date || today })
    var key = JSON.stringify(fields)
    if (written.current === null) {
      written.current = key          // first run: the form as seeded
      if (!climbs.length || savedId.current) return
    }
    if (key === written.current) return
    written.current = key
    if (!climbs.length) {
      // The last climb removed — a session with no climbs is not a session.
      if (savedId.current) deleteSession(savedId.current)
      savedId.current = null
      return
    }
    if (savedId.current) { updateSession(savedId.current, fields); return }
    var id = uuid()
    addSession(Object.assign({
      id: id, type: 'climb', routineId: null, routineName: null,
      exercises: [], hangGrips: [], endedAt: null,
    }, fields))
    savedId.current = id
  }, [live, climbs, difficulty, notes, location, venue, date]) // eslint-disable-line react-hooks/exhaustive-deps -- writes on form changes only

  function changeVenue(name, ref) {
    setLocation(name)
    setVenue(ref ? { id: ref.id, name: ref.name } : null)
  }

  function pickDiscipline(val) {
    if (val === discipline) return
    setDiscipline(val)
    setGrade(null)   // grade list changes, reset selection
    setUndo(null)
  }

  // Picking the next grade moves on from the last climb: the line under the
  // buttons goes back to naming the grade. The list can still change it.
  function pickGrade(g) {
    setGrade(g)
    setUndo(null)
  }

  function logClimb(outcome) {
    if (!discipline || !grade) return
    var at = Date.now()
    if (at - lastTap.current < DOUBLE_TAP_MS) return
    lastTap.current = at
    var climb = {
      id:          uuid(),
      grade:       grade,
      gradeSystem: discMeta.gradeSystem,
      discipline:  discipline,
      outcome:     outcome,
      attempts:    1,
      routeId:     null,
      gymId:       null,
      centreId:    null,
    }
    setUndo({ text: 'Added ' + grade + ' · ' + outcomeLabel(outcome), climbs: climbs })
    setClimbs([climb].concat(climbs))
    setOpenId(null)
    setError(null)
  }

  function undoLast() {
    if (!undo) return
    setClimbs(undo.climbs)
    setUndo(null)
    setOpenId(null)
  }

  function toggleClimb(id) {
    setOpenId(openId === id ? null : id)
    setConfirmLast(false)
  }

  function changeClimb(id, fields) {
    setClimbs(climbs.map(function (c) { return c.id === id ? Object.assign({}, c, fields) : c }))
    setUndo(null)   // its copy of the list is from before this change
  }

  // The only climb of a session being continued: removing it deletes the
  // session and closes this form, taking *Undo* with it, so it asks first.
  var removeEndsIt = live && editing && climbs.length === 1

  function removeClimb(climb) {
    if (removeEndsIt && !confirmLast) { setConfirmLast(true); return }
    setUndo({ text: 'Removed ' + climb.grade + ' · ' + outcomeLabel(climb.outcome), climbs: climbs })
    setClimbs(climbs.filter(function (c) { return c.id !== climb.id }))
    setOpenId(null)
  }

  // Done (live): everything is already written; this finishes the session.
  // A session does not close without a feel (BTL-B109, Ben: "you'll be forced
  // to choose the effort level") — it stays open, saved, until one is picked.
  function handleDone() {
    if (!climbs.length) { setError('Log at least one climb first'); return }
    if (!difficulty) { setError(FEEL_NEEDED); return }
    var sessionDate = date || today
    var doneId = savedId.current
    if (savedId.current) updateSession(savedId.current, Object.assign(
      climbSessionFields({ climbs: climbs, difficulty: difficulty, notes: notes, location: location, venueId: venue ? venue.id : null, date: sessionDate }),
      { endedAt: now() }
    ))

    // Let go of the session before clearing the form, so the empty form is
    // not read as "the last climb was removed".
    savedId.current = null
    written.current = null
    setClimbs([])
    setGrade(null)      // the discipline stays: the next session is most likely the same one
    setUndo(null)
    setOpenId(null)
    setShowAll(!live)
    setAllGrades(false)
    setDifficulty(null)
    setNotes('')
    setDate(localToday())
    setError(null)
    scrollToTop()
    onSaved(doneId)
  }

  function handleSave() {
    if (!climbs.length) { setError('Log at least one climb first'); return }
    if (!difficulty)    { setError(FEEL_TO_SAVE); return }

    // Stamp location onto each climb
    var loc = location.trim() || null
    var stampedClimbs = climbs.slice().reverse().map(function (c) {
      return Object.assign({}, c, { location: loc })
    })

    var ts = new Date().toISOString()
    var venueId = venue ? venue.id : null

    if (editing) {
      updateSession(initialSession.id, {
        date:       date || ts.slice(0, 10),
        discipline: deriveSessionDiscipline(climbs),
        difficulty: difficulty,
        notes:      notes,
        location:   loc,
        venueId:    venueId,
        climbs:     stampedClimbs,
      })
      onSaved()
      return
    }

    addSession({
      date:        date || ts.slice(0, 10),
      type:        'climb',
      discipline:  deriveSessionDiscipline(climbs),
      routineId:   null,
      routineName: null,
      difficulty:  difficulty,
      notes:       notes,
      location:    loc,
      venueId:     venueId,
      exercises:   [],
      climbs:      stampedClimbs,
      hangGrips:   [],
    })

    // Reset for next session (keep location — likely same venue next time)
    setClimbs([])
    setGrade(null)      // the discipline stays: the next session is most likely the same one
    setUndo(null)
    setOpenId(null)
    setShowAll(!live)
    setAllGrades(false)
    setDifficulty(null)
    setNotes('')
    setDate(localToday())
    setError(null)
    scrollToTop()
    onSaved()
  }

  var canLog  = !!discipline && !!grade
  var canSave = live ? climbs.length > 0 : climbs.length > 0 && !!difficulty

  // The picked grade's level, in words — "V4 · Advanced" — the same line the
  // goal picker draws (2026-09-18, Ben: the logger's chips should carry the
  // level the way the goal's do). It shares the line under the outcome
  // buttons with *Added … Undo*.
  var pickedLevel = grade && discMeta ? gradeLevel(grade, discMeta.gradeSystem) : null
  var pickedLc    = pickedLevel ? (LEVEL_COLOR[pickedLevel] || null) : null

  return (
    <div className="flex flex-col gap-0">

      {/* Discipline selector */}
      <div className="px-4 pb-3">
        <div className="flex gap-2">
          {DISCIPLINES.map(function (d) {
            var active = discipline === d.value
            return (
              <button
                key={d.value}
                onClick={function () { pickDiscipline(d.value) }}
                className="flex-1 py-2 rounded-xl text-sm font-bold transition-colors border-2"
                style={
                  active
                    ? { background: d.accent, borderColor: d.accent, color: '#fff',    fontFamily: "'Barlow Condensed', sans-serif" }
                    : { background: '#f8f9fc', borderColor: '#e5e7ef', color: '#6b7189', fontFamily: "'Barlow Condensed', sans-serif" }
                }
              >
                {d.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Grade chips. The number takes its level's colour — grey through teal,
          blue, purple, orange, red, amber up the ladder — as it does on the
          goal picker, so the bands read at a glance while you pick. The picked
          chip keeps the discipline's accent: that one says "selected", and it
          stays selected until another is tapped. */}
      {discMeta ? (
        <div className="px-4 pb-3">
          <div className="grid grid-cols-5 md:grid-cols-10 gap-2">
            {gradeChips.map(function (g) {
              var active = grade === g
              return (
                <button
                  key={g}
                  type="button"
                  onClick={function () { pickGrade(g) }}
                  aria-pressed={active}
                  className="h-11 rounded-xl text-base font-bold transition-colors border"
                  style={
                    active
                      ? { ...condensed, background: accent, borderColor: accent, color: '#fff' }
                      : { ...condensed, background: '#fff', borderColor: '#e5e7ef', color: gradeColor(g, discMeta.gradeSystem) }
                  }
                >
                  {g}
                </button>
              )
            })}
            <button
              type="button"
              onClick={function () { setAllGrades(!allGrades) }}
              aria-expanded={allGrades}
              aria-label={allGrades ? 'Show fewer grades' : 'Show all grades'}
              className="h-11 rounded-xl text-sm font-bold text-[#6b7189] flex items-center justify-center gap-0.5"
              style={condensed}
            >
              {allGrades ? 'Fewer' : 'All'}
              <ChevronDown size={14} style={{ transform: allGrades ? 'rotate(180deg)' : 'none' }} />
            </button>
          </div>
        </div>
      ) : (
        <div className="px-4 pb-3">
          <p className="text-sm text-[#7a8299] text-center py-2">Pick a discipline to see grades</p>
        </div>
      )}

      {/* Outcome buttons */}
      <div className="px-4 pb-3">
        <div className="flex gap-2">
          {OUTCOMES.map(function (o) {
            return (
              <button
                key={o.value}
                type="button"
                onClick={function () { logClimb(o.value) }}
                disabled={!canLog}
                className="flex-1 h-12 rounded-xl text-base font-bold transition-[background-color,transform] active:scale-95"
                style={
                  canLog
                    ? { ...condensed, background: o.fill, color: '#fff' }
                    : { ...condensed, background: '#ffffff', boxShadow: 'inset 0 0 0 1px #e5e7ef', color: '#9aa0b4', cursor: 'not-allowed' }
                }
              >
                {o.label}
              </button>
            )
          })}
        </div>

        {/* One line, always the same height: what to do, then the grade you
            are on, then what the last tap did and the way back from it. */}
        <div className="h-11 mt-2 flex items-center justify-center gap-2 text-[13px]" aria-live="polite">
          {undo ? (
            <>
              <span className="flex-1 min-w-0 truncate font-semibold text-[#3d4258]">{undo.text}</span>
              <button
                type="button"
                onClick={undoLast}
                className="h-11 px-4 -mr-2 rounded-xl text-sm font-bold text-[#4f7ef8] shrink-0"
                style={condensed}
              >
                Undo
              </button>
            </>
          ) : pickedLevel ? (
            <span className="font-bold" style={{ ...condensed, color: pickedLc ? pickedLc.color : '#6b7189' }}>
              {grade + ' · ' + pickedLevel}
            </span>
          ) : (
            <span className="text-xs text-[#7a8299]">
              {discMeta ? 'Pick a grade, then how it went today' : 'Select discipline + grade first'}
            </span>
          )}
        </div>
      </div>

      {/* Logged climbs — newest first. A row opens to be changed or removed. */}
      {climbs.length > 0 && (
        <div className="bg-white rounded-2xl mx-4 overflow-hidden border border-[#e5e7ef] mb-4 shadow-[0_1px_3px_rgba(26,29,46,0.06)]">
          <div className="pl-4 pr-1 h-11 bg-[#f8f9fc] border-b border-[#e5e7ef] flex items-center justify-between gap-2">
            <p className="text-[13px] font-bold text-[#3d4258] truncate" style={condensed}>
              {climbSummaryLine(climbs)}
            </p>
            {climbs.length > RECENT_CLIMBS && (
              <button
                type="button"
                onClick={function () { setShowAll(!showAll); setOpenId(null) }}
                aria-expanded={showAll}
                className="h-11 px-3 text-[13px] font-bold text-[#4f7ef8] shrink-0"
                style={condensed}
              >
                {showAll ? 'Show fewer' : 'Show all'}
              </button>
            )}
          </div>
          {(showAll ? climbs : climbs.slice(0, RECENT_CLIMBS)).map(function (c) {
            var outMeta   = OUTCOMES.find(function (o) { return o.value === c.outcome })
            var discLabel = DISCIPLINES.find(function (d) { return d.value === c.discipline })
            var open      = openId === c.id
            var ladder    = gradeLadder(c.discipline)
            var gi        = ladder.indexOf(c.grade)
            return (
              <div key={c.id} className="border-b border-[#f0f1f5] last:border-0">
                <button
                  type="button"
                  onClick={function () { toggleClimb(c.id) }}
                  aria-expanded={open}
                  aria-label={'Change ' + c.grade + ' ' + outcomeLabel(c.outcome)}
                  className="w-full h-11 flex items-center gap-3 px-4 text-left"
                >
                  <span
                    className="font-bold text-sm w-12 shrink-0"
                    style={{ ...condensed, color: gradeColor(c.grade, climbGradeSystem(c)) }}
                  >
                    {c.grade}
                  </span>
                  <span className="text-xs text-[#6b7189] flex-1">
                    {discLabel ? discLabel.label : ''}
                  </span>
                  <span
                    className="text-xs font-semibold shrink-0"
                    style={{ color: outMeta ? outMeta.fill : '#6b7189' }}
                  >
                    {outcomeLabel(c.outcome)}
                  </span>
                  <ChevronDown size={14} className="text-[#9aa0b4] shrink-0" style={{ transform: open ? 'rotate(180deg)' : 'none' }} />
                </button>

                {open && (
                  <div className="px-4 pb-3 flex flex-col gap-2 bg-[#f8f9fc] pt-3">
                    <div className="flex gap-2">
                      {OUTCOMES.map(function (o) {
                        var on = c.outcome === o.value
                        return (
                          <button
                            key={o.value}
                            type="button"
                            onClick={function () { changeClimb(c.id, { outcome: o.value }) }}
                            aria-label={'Change to ' + o.label}
                            aria-pressed={on}
                            className="flex-1 h-11 rounded-xl text-sm font-bold border"
                            style={on
                              ? { ...condensed, background: o.fill, borderColor: o.fill, color: '#fff' }
                              : { ...condensed, background: '#fff', borderColor: '#e5e7ef', color: '#6b7189' }}
                          >
                            {o.label}
                          </button>
                        )
                      })}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label="One grade easier"
                        disabled={gi <= 0}
                        onClick={function () { changeClimb(c.id, { grade: ladder[gi - 1] }) }}
                        className="w-11 h-11 rounded-xl border border-[#e5e7ef] bg-white flex items-center justify-center text-[#3d4258] disabled:text-[#d4d6e0]"
                      >
                        <Minus size={16} />
                      </button>
                      <span className="w-10 text-center text-base font-bold" style={{ ...condensed, color: gradeColor(c.grade, climbGradeSystem(c)) }}>
                        {c.grade}
                      </span>
                      <button
                        type="button"
                        aria-label="One grade harder"
                        disabled={gi === -1 || gi === ladder.length - 1}
                        onClick={function () { changeClimb(c.id, { grade: ladder[gi + 1] }) }}
                        className="w-11 h-11 rounded-xl border border-[#e5e7ef] bg-white flex items-center justify-center text-[#3d4258] disabled:text-[#d4d6e0]"
                      >
                        <Plus size={16} />
                      </button>
                      <button
                        type="button"
                        onClick={function () { removeClimb(c) }}
                        className="ml-auto h-11 px-3 rounded-xl text-sm font-bold flex items-center gap-1.5"
                        style={confirmLast
                          ? { ...condensed, background: '#e11d48', color: '#fff' }
                          : { ...condensed, background: '#fff5f5', color: '#e11d48' }}
                      >
                        <Trash2 size={14} />
                        {confirmLast ? 'Delete session?' : 'Remove'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Session footer */}
      <div className="mx-4 bg-white rounded-2xl border border-[#e5e7ef] px-4 pt-4 pb-4 flex flex-col gap-3 mb-4 shadow-[0_1px_3px_rgba(26,29,46,0.06)]">
        <SessionFeel value={difficulty} onChange={function (n) { setDifficulty(n); setError(null) }} />

        {/* Venue — typed, or a tap on one of the athlete's, one near the phone,
            or one on the shared registry; the session carries the venue's id */}
        <VenuePicker
          value={location}
          venue={venue}
          onChange={changeVenue}
          accent={accent}
          autoLocate={!editing || sameDayEdit}
        />

        <textarea
          value={notes}
          onChange={function (e) { setNotes(e.target.value) }}
          placeholder="Anything to note about this session..."
          rows={2}
          className="w-full px-3 py-2 rounded-xl border border-[#e5e7ef] text-sm text-[#1a1d2e] placeholder:text-[#bbbcc8] focus:outline-none focus:border-[#c0622a] resize-none transition-colors"
        />

        <SessionDateRow value={date} onChange={setDate} />

        {error && <p className="text-xs text-red-500">{error}</p>}

        {live && climbs.length > 0 && !error && (
          <p className="text-[12px] text-[#6b7189] text-center -mb-1">
            Saved · {climbs.length} climb{climbs.length !== 1 ? 's' : ''}{difficulty ? '' : ' · no feel yet'}
          </p>
        )}

        <button
          onClick={live ? handleDone : handleSave}
          className="w-full py-3 rounded-xl text-white font-bold transition-opacity"
          style={{
            // Not ready: a quiet grey, not a faded block of the accent — the
            // faded block was the heaviest thing on the page at the moment it
            // could not be used.
            background: canSave ? accent : '#f1f2f6',
            color:      canSave ? '#fff' : '#9aa0b4',
            fontFamily: "'Barlow Condensed', sans-serif",
            fontSize:   '16px',
          }}
        >
          {live ? 'Done' : saveLabel(editing)}
        </button>
      </div>

    </div>
  )
}
