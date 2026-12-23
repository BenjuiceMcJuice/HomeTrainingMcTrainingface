import { useState } from 'react'
import { Link } from 'react-router-dom'
import { X, Pencil, Trash2, AlertCircle, Trophy, Play } from 'lucide-react'
import { isOpenSession, sessionAccent } from '../../lib/sessions'
import useSessions from '../../hooks/useSessions'
import useWeightLog from '../../hooks/useWeightLog'
import { getMETRange, estimateCalories, getPaceMET, getSwimKcalRange, deriveSessionMetres, gradeColor, gradeLevel, climbGradeSystem } from '../../lib/stats'
import GymLogSheet from './GymLogSheet'
import ClimbEditSheet from './ClimbEditSheet'
import HangboardEditSheet from './HangboardEditSheet'
import CardioLogSheet from './CardioLogSheet'
import { placingText, sessionDeletable } from '../../lib/competition'
import { localToday } from '../../lib/dates'
import Layer from '../ui/Layer'
import SessionCoach from './SessionCoach'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

var DIFFICULTY_LABEL = ['Easy', 'Moderate', 'Hard', 'Very Hard', 'Max']
var DIFFICULTY_COLOR = {
  1: { bg: '#dcfce7', color: '#16a34a' },
  2: { bg: '#fef9c3', color: '#a16207' },
  3: { bg: '#ffedd5', color: '#c2410c' },
  4: { bg: '#fee2e2', color: '#dc2626' },
  5: { bg: '#18181b', color: '#fff'    },
}
var OUTCOME_LABEL = {
  flashed: 'Flash',
  sent:    'Send',
  repeat:  'Repeat',
  attempt: 'Attempt',
}
var OUTCOME_COLOR = {
  flashed: '#2a9d5c',
  sent:    '#4f7ef8',
  repeat:  '#7b93d9',
  attempt: '#7a8299',
}

function formatDate(dateStr) {
  try {
    return new Date(dateStr + 'T12:00:00').toLocaleDateString('en-GB', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    })
  } catch {
    return dateStr
  }
}

/**
 * " · +10kg", " · -10kg assisted" or "". The loggers store assisted weight as a
 * negative number with the mode set; older records carry a positive number and
 * the mode. Read the mode first, the sign second — testing `weightKg > 0` for
 * both hid every assisted hang as bodyweight (2026-10-11).
 */
function hangLoadLabel(g) {
  var kg = Math.abs(Number(g.weightKg) || 0)
  if (!kg) return ''
  if (g.weightMode === 'assisted' || (!g.weightMode && g.weightKg < 0)) return ' · -' + kg + 'kg assisted'
  return ' · +' + kg + 'kg'
}

function SectionHeading({ children }) {
  return (
    <p
      className="text-[12px] font-bold text-[#6b7189] uppercase tracking-widest mb-2"
      style={{ fontFamily: "'Barlow Condensed', sans-serif" }}
    >
      {children}
    </p>
  )
}

// ---------------------------------------------------------------------------
// Gym detail
// ---------------------------------------------------------------------------

function GymDetail({ session }) {
  var diff      = session.difficulty
  var diffStyle = DIFFICULTY_COLOR[diff] || DIFFICULTY_COLOR[3]

  return (
    <div className="flex flex-col gap-5">
      {/* Effort */}
      <div>
        <SectionHeading>Effort</SectionHeading>
        <span
          className="inline-flex items-center px-3 py-1 rounded-lg text-sm font-bold"
          style={{ background: diffStyle.bg, color: diffStyle.color, fontFamily: "'Barlow Condensed', sans-serif" }}
        >
          {diff} — {diff ? DIFFICULTY_LABEL[diff - 1] : '—'}
        </span>
      </div>

      {/* Exercises */}
      {session.exercises.length > 0 && (
        <div>
          <SectionHeading>Exercises</SectionHeading>
          <div className="flex flex-col gap-3">
            {session.exercises.map(function (se, i) {
              var skipped = se.done === false
              return (
                <div
                  key={se.exerciseId + '-' + i}
                  className="bg-[#f8f9fc] rounded-xl overflow-hidden border"
                  style={{
                    borderColor: skipped ? '#fed7aa' : '#e5e7ef',
                    opacity:     skipped ? 0.6 : 1,
                  }}
                >
                  <div className="px-3 py-2.5 border-b border-[#e5e7ef] flex items-center justify-between gap-2">
                    <p
                      className="text-sm font-semibold text-[#1a1d2e]"
                      style={skipped ? { textDecoration: 'line-through', textDecorationColor: '#c2410c' } : undefined}
                    >
                      {se.name}
                    </p>
                    {skipped && (
                      <span
                        className="shrink-0 text-[11px] font-bold px-1.5 py-0.5 rounded"
                        style={{ background: '#fff7ed', color: '#c2410c', fontFamily: "'Barlow Condensed', sans-serif" }}
                      >
                        SKIPPED
                      </span>
                    )}
                  </div>
                  <div className="px-3 pt-2 pb-1">
                    {/* Column headers */}
                    <div className="flex items-center gap-2 pb-1 text-[12px] font-bold text-[#6b7189] uppercase tracking-wide">
                      <span className="w-8 text-center">Set</span>
                      <span className="flex-1 text-center">{se.trackingType === 'time' ? 'Secs' : 'Reps'}</span>
                      <span className="w-20 text-center">Weight</span>
                    </div>
                    {se.sets.map(function (s, si) {
                      return (
                        <div key={si} className="flex items-center gap-2 py-1.5 border-t border-[#f0f1f5]">
                          <span className="w-8 text-xs font-bold text-[#6b7189] text-center shrink-0">{si + 1}</span>
                          <span className="flex-1 text-sm text-[#1a1d2e] text-center">{s.reps}</span>
                          <span className="w-20 text-sm text-center text-[#6b7189]">
                            {s.weight === 0 ? 'BW' : s.weight > 0 ? '+' + s.weight + ' kg' : s.weight + ' kg'}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Notes */}
      {session.notes ? (
        <div>
          <SectionHeading>Notes</SectionHeading>
          <p className="text-sm text-[#1a1d2e] leading-relaxed">{session.notes}</p>
        </div>
      ) : null}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Climb detail
// ---------------------------------------------------------------------------

function ClimbDetail({ session }) {
  return (
    <div className="flex flex-col gap-5">
      {session.location && (
        <p className="text-xs text-[#6b7189]">
          <span className="font-semibold">📍</span> {session.location}
        </p>
      )}
      {session.climbs.length > 0 ? (
        <div>
          <SectionHeading>Climbs</SectionHeading>
          <div className="bg-[#f8f9fc] rounded-xl overflow-hidden border border-[#e5e7ef]">
            {session.climbs.map(function (c, i) {
              // Grade in its level's colour with the level word beside it, the
              // same reading as the History card and the logger's chips.
              var system = climbGradeSystem(c)
              var level  = gradeLevel(c.grade, system)
              var color  = gradeColor(c.grade, system)
              return (
                <div key={c.id || i} className="flex items-center gap-3 px-3 py-2.5 border-b border-[#f0f1f5] last:border-0">
                  <span className="text-sm font-bold w-12 shrink-0" style={{ color: color }}>{c.grade}</span>
                  {level && (
                    <span className="text-[12px] font-bold uppercase tracking-wide w-24 shrink-0" style={{ color: color, fontFamily: "'Barlow Condensed', sans-serif" }}>
                      {level}
                    </span>
                  )}
                  <span className="flex-1 text-xs font-semibold" style={{ color: OUTCOME_COLOR[c.outcome] }}>
                    {OUTCOME_LABEL[c.outcome] || c.outcome}
                  </span>
                  {c.attempts > 1 && (
                    <span className="text-xs text-[#7a8299]">{c.attempts} att</span>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      ) : (
        <p className="text-sm text-[#6b7189]">No climbs logged.</p>
      )}

      {session.notes ? (
        <div>
          <SectionHeading>Notes</SectionHeading>
          <p className="text-sm text-[#1a1d2e] leading-relaxed">{session.notes}</p>
        </div>
      ) : null}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Hangboard detail
// ---------------------------------------------------------------------------

function HangboardDetail({ session }) {
  return (
    <div className="flex flex-col gap-5">
      {session.hangGrips.length > 0 ? (
        <div>
          <SectionHeading>Grips</SectionHeading>
          <div className="flex flex-col gap-2">
            {session.hangGrips.map(function (g, i) {
              return (
                <div key={g.id || i} className="bg-[#f8f9fc] rounded-xl border border-[#e5e7ef] px-3 py-2.5">
                  <p className="text-sm font-semibold text-[#1a1d2e] mb-1">{g.gripName || g.grip}</p>
                  <p className="text-xs text-[#6b7189]">
                    {g.sets} sets × {g.reps} reps · {g.activeSecs}s on / {g.restSecs}s off
                    {hangLoadLabel(g)}
                  </p>
                </div>
              )
            })}
          </div>
        </div>
      ) : (
        <p className="text-sm text-[#6b7189]">No grips logged.</p>
      )}

      {session.notes ? (
        <div>
          <SectionHeading>Notes</SectionHeading>
          <p className="text-sm text-[#1a1d2e] leading-relaxed">{session.notes}</p>
        </div>
      ) : null}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Cardio detail
// ---------------------------------------------------------------------------

function capitalise(str) {
  if (!str) return ''
  return str.charAt(0).toUpperCase() + str.slice(1)
}

var STROKE_LABEL = {
  breaststroke: 'Breaststroke',
  front_crawl:  'Front Crawl',
  backstroke:   'Backstroke',
  butterfly:    'Butterfly',
  general:      'General',
}

function CardioDetail({ session }) {
  var { entries: weightEntries } = useWeightLog()

  var diff      = session.difficulty
  var diffStyle = DIFFICULTY_COLOR[diff] || DIFFICULTY_COLOR[3]
  var activity  = session.cardioLabel || capitalise(session.cardioActivity) || 'Cardio'

  var derivedMetres = (
    session.cardioActivity === 'swim' &&
    session.cardioQuantity &&
    session.cardioUnit === 'lengths' &&
    session.cardioPoolLength
  ) ? Math.round(session.cardioQuantity * session.cardioPoolLength) : null

  // Calorie estimate: use stamped values when available; fall back to recalculation for old sessions
  var kcalDisplay = null
  var weightStale = false
  if (session.cardioKcalLow && session.cardioKcalHigh) {
    kcalDisplay = '~' + session.cardioKcalLow + '–' + session.cardioKcalHigh + ' kcal'
  } else {
    var metres = deriveSessionMetres(session)
    var sorted = (weightEntries || []).slice().sort(function (a, b) {
      return b.date > a.date ? 1 : -1
    })
    var weightEntry = null
    for (var i = 0; i < sorted.length; i++) {
      if (sorted[i].date <= session.date) { weightEntry = sorted[i]; break }
    }
    if (weightEntry) {
      var daysDiff = Math.round(
        (new Date(session.date + 'T12:00:00') - new Date(weightEntry.date + 'T12:00:00')) / 86400000
      )
      weightStale = daysDiff > 14
      if (session.cardioActivity === 'swim' && metres) {
        var swimKcal = getSwimKcalRange(session.cardioStrokeType || null, metres, weightEntry.weight)
        if (swimKcal) kcalDisplay = '~' + swimKcal.low + '–' + swimKcal.high + ' kcal'
      } else if (session.cardioDurationMins && diff) {
        var metRange = metres
          ? getPaceMET(session.cardioActivity, null, metres, session.cardioDurationMins)
          : getMETRange(session.cardioActivity, null, diff, session.cardioSportKey || null)
        if (metRange) {
          var kcal = estimateCalories(metRange, weightEntry.weight, session.cardioDurationMins)
          kcalDisplay = '~' + kcal.low + '–' + kcal.high + ' kcal'
        }
      }
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Activity + stats row */}
      <div className="flex flex-wrap gap-3">
        <div className="flex flex-col gap-1">
          <p className="text-[12px] font-bold text-[#6b7189] uppercase tracking-widest"
             style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>Activity</p>
          <span
            className="inline-flex items-center px-3 py-1 rounded-lg text-sm font-bold"
            style={{ background: '#ecfdf5', color: '#0d9488', fontFamily: "'Barlow Condensed', sans-serif" }}
          >
            {activity}
            {session.cardioActivity === 'swim' && session.cardioStrokeType && session.cardioStrokeType !== 'general' && (
              <span className="ml-1.5 font-normal text-[#0d9488] opacity-70 text-xs">
                {STROKE_LABEL[session.cardioStrokeType]}
              </span>
            )}
          </span>
        </div>

        {session.cardioDurationMins && (
          <div className="flex flex-col gap-1">
            <p className="text-[12px] font-bold text-[#6b7189] uppercase tracking-widest"
               style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>Duration</p>
            <span
              className="inline-flex items-center px-3 py-1 rounded-lg text-sm font-bold"
              style={{ background: '#f8f9fc', color: '#1a1d2e', fontFamily: "'Barlow Condensed', sans-serif" }}
            >
              {session.cardioDurationMins} min
            </span>
          </div>
        )}

        {session.cardioQuantity && session.cardioUnit && (
          <div className="flex flex-col gap-1">
            <p className="text-[12px] font-bold text-[#6b7189] uppercase tracking-widest"
               style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>
              {session.cardioActivity === 'swim' ? 'Lengths' : 'Distance'}
            </p>
            <span
              className="inline-flex items-center px-3 py-1 rounded-lg text-sm font-bold"
              style={{ background: '#f8f9fc', color: '#1a1d2e', fontFamily: "'Barlow Condensed', sans-serif" }}
            >
              {session.cardioQuantity} {session.cardioUnit}
              {derivedMetres !== null && (
                <span className="ml-1.5 font-normal text-[#6b7189]">
                  ({derivedMetres >= 1000
                    ? (derivedMetres / 1000).toFixed(1) + ' km'
                    : derivedMetres + ' m'})
                </span>
              )}
            </span>
          </div>
        )}

        {diff && (
          <div className="flex flex-col gap-1">
            <p className="text-[12px] font-bold text-[#6b7189] uppercase tracking-widest"
               style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>Effort</p>
            <span
              className="inline-flex items-center px-3 py-1 rounded-lg text-sm font-bold"
              style={{ background: diffStyle.bg, color: diffStyle.color, fontFamily: "'Barlow Condensed', sans-serif" }}
            >
              {DIFFICULTY_LABEL[diff - 1]}
            </span>
          </div>
        )}

        {kcalDisplay && (
          <div className="flex flex-col gap-1">
            <p className="text-[12px] font-bold text-[#6b7189] uppercase tracking-widest"
               style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>Est. Burn</p>
            <span
              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-sm font-bold"
              style={{ background: '#fff7ed', color: '#c2410c', fontFamily: "'Barlow Condensed', sans-serif" }}
            >
              {kcalDisplay}
              {weightStale && (
                <AlertCircle size={11} title="Weight data is over 14 days old" />
              )}
            </span>
          </div>
        )}
      </div>

      {!kcalDisplay && session.cardioDurationMins && diff && getMETRange(session.cardioActivity, null, diff, session.cardioSportKey || null) && (
        <p className="text-[12px] text-[#7a8299]">
          Log your weight in the Health tab to see a calorie estimate.
        </p>
      )}

      {session.notes ? (
        <div>
          <SectionHeading>Notes</SectionHeading>
          <p className="text-sm text-[#1a1d2e] leading-relaxed">{session.notes}</p>
        </div>
      ) : null}
    </div>
  )
}

// ---------------------------------------------------------------------------
// SessionDetailSheet — public component
// ---------------------------------------------------------------------------

/**
 * @param {{ session: import('../../lib/types').Session | null, open: boolean, onClose: () => void }} props
 */
export default function SessionDetailSheet({ session, open, onClose }) {
  const { deleteSession } = useSessions()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [editOpen, setEditOpen]           = useState(false)

  if (!open || !session) return null

  var heading = session.comp
    ? session.comp.name
    : session.type === 'gym'
    ? (session.routineName || (session.exercises.length > 0 ? session.exercises[0].name : 'Gym session'))
    : session.type === 'hangboard'
      ? (session.routineName || 'Hangboard')
      : session.type === 'climb'
        ? ({ boulder: 'Bouldering', lead: 'Lead climbing', toprope: 'Top rope' }[session.discipline] || 'Climbing')
        : session.type === 'cardio'
          ? (session.cardioLabel || capitalise(session.cardioActivity) || 'Cardio')
          : 'Session'

  function handleDelete() {
    if (!confirmDelete) {
      setConfirmDelete(true)
      return
    }
    deleteSession(session.id)
    setConfirmDelete(false)
    onClose()
  }

  function handleEdit() {
    setEditOpen(true)
  }

  function handleEditSaved() {
    setEditOpen(false)
    onClose()
  }

  // A competition scorecard is edited on the scorecard, never in the climb
  // editor (its climbs are derived from the card), and cannot be deleted
  // while the comp is live — the card is the entry (spec §7). Free once it
  // closes, its organiser deletes it, or a week after (BTL-B138).
  var isComp  = !!session.comp
  var compGone = isComp && !!session.comp.gone
  var compLive = isComp && !sessionDeletable(session, localToday())
  // An open session goes back to the logger it is still being logged in,
  // where Done closes it with a feel (BTL-B109) — not to the edit sheet.
  var isOpen  = isOpenSession(session)
  var canEdit = !isComp && (session.type === 'gym' || session.type === 'climb' || session.type === 'hangboard' || session.type === 'cardio')

  return (
    <Layer>
    <>
      <div className="fixed inset-0 z-50 flex flex-col justify-end">
        {/* Backdrop */}
        <div
          className="absolute inset-0 bg-black/40"
          onClick={function () { setConfirmDelete(false); onClose() }}
        />

        {/* Sheet */}
        <div
          className="relative bg-white rounded-t-2xl flex flex-col"
          style={{ maxHeight: '92vh' }}
        >
          {/* Header */}
          <div className="flex items-start justify-between px-4 py-4 border-b border-[#e5e7ef] shrink-0">
            <div>
              <p
                className="font-black text-[#1a1d2e] leading-tight"
                style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: '20px' }}
              >
                {heading}
              </p>
              <p className="text-xs text-[#6b7189] mt-0.5">{formatDate(session.date)}</p>
            </div>
            <button
              onClick={function () { setConfirmDelete(false); onClose() }}
              className="p-2 rounded-xl text-[#6b7189] hover:bg-[#f4f5f9] transition-colors shrink-0"
            >
              <X size={20} />
            </button>
          </div>

          {/* Body — scrollable */}
          <div className="overflow-y-auto flex-1 px-4 py-4">
            {isComp && session.comp.placing && (
              <div className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 mb-3" style={{ background: '#eef1ff' }}>
                <Trophy size={16} style={{ color: '#4f7ef8' }} className="shrink-0" />
                <p className="text-sm text-[#1a1d2e]"><span className="font-black" style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>Final result:</span> {placingText(session.comp.placing)}</p>
              </div>
            )}
            {session.type === 'gym'       && <GymDetail       session={session} />}
            {session.type === 'climb'     && <ClimbDetail     session={session} />}
            {session.type === 'climb' && !isComp && !isOpen && (
              <div className="mt-5 empty:hidden"><SessionCoach session={session} /></div>
            )}
            {session.type === 'hangboard' && <HangboardDetail session={session} />}
            {session.type === 'cardio'    && <CardioDetail    session={session} />}
          </div>

          {/* Footer */}
          <div className="shrink-0 border-t border-[#e5e7ef] bg-white px-4 pt-3 pb-6 flex gap-2">
            {/* Edit — or, for a comp session, the scorecard */}
            {compGone ? (
              <span className="text-[12px] text-[#6b7189] self-center" style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>The organiser deleted this comp</span>
            ) : isComp ? (
              <Link
                to={'/comp/' + session.comp.code + '/card'}
                onClick={onClose}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border text-sm font-semibold transition-colors"
                style={{ borderColor: '#e5e7ef', color: '#4f7ef8', background: '#eef1ff' }}
              >
                <Trophy size={14} />
                {compLive ? 'Open scorecard' : 'See the card'}
              </Link>
            ) : isOpen ? (
              <Link
                to="/log"
                state={{ continueSession: session.id }}
                onClick={onClose}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold text-white transition-colors"
                style={{ background: sessionAccent(session) }}
              >
                <Play size={14} />
                Continue logging
              </Link>
            ) : (
            <button
              onClick={handleEdit}
              disabled={!canEdit}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border text-sm font-semibold transition-colors"
              style={canEdit
                ? { borderColor: '#e5e7ef', color: '#1a1d2e', background: '#f8f9fc' }
                : { borderColor: '#f0f1f5', color: '#7a8299', background: '#fafafa', cursor: 'not-allowed' }
              }
            >
              <Pencil size={14} />
              Edit
            </button>
            )}

            {/* Spacer */}
            <div className="flex-1" />

            {/* Delete — not while a comp is live */}
            {compLive ? (
              <span className="text-[12px] text-[#7a8299] self-center" style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>Can be deleted after the comp closes</span>
            ) : (
            <button
              onClick={handleDelete}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border text-sm font-semibold transition-colors"
              style={confirmDelete
                ? { background: '#e11d48', borderColor: '#e11d48', color: '#fff' }
                : { borderColor: '#fee2e2', color: '#e11d48', background: '#fff5f5' }
              }
            >
              <Trash2 size={14} />
              {confirmDelete ? 'Confirm delete' : 'Delete'}
            </button>
            )}
          </div>
        </div>
      </div>

      {/* Edit sheet — gym */}
      {session.type === 'gym' && (
        <GymLogSheet
          source={null}
          open={editOpen}
          onClose={function () { setEditOpen(false) }}
          onSaved={handleEditSaved}
          initialSession={session}
        />
      )}

      {/* Edit sheet — climb (never for a comp session) */}
      {session.type === 'climb' && !isComp && (
        <ClimbEditSheet
          session={session}
          open={editOpen}
          onClose={function () { setEditOpen(false) }}
          onSaved={handleEditSaved}
        />
      )}

      {/* Edit sheet — hangboard */}
      {session.type === 'hangboard' && (
        <HangboardEditSheet
          session={session}
          open={editOpen}
          onClose={function () { setEditOpen(false) }}
          onSaved={handleEditSaved}
        />
      )}

      {/* Edit sheet — cardio */}
      {session.type === 'cardio' && (
        <CardioLogSheet
          open={editOpen}
          onClose={function () { setEditOpen(false) }}
          onSaved={handleEditSaved}
          initialSession={session}
        />
      )}
    </>
    </Layer>
  )
}
