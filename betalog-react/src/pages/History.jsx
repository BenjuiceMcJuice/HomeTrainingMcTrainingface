import { useState, useEffect } from 'react'
import useCompetitions from '../hooks/useCompetitions'
import useSessions from '../hooks/useSessions'
import useWeightLog from '../hooks/useWeightLog'
import useDrinkLog from '../hooks/useDrinkLog'
import useMood from '../hooks/useMood'
import useOffPeriods from '../hooks/useOffPeriods'
import useProfile from '../hooks/useProfile'
import useGoals from '../hooks/useGoals'
import SessionCard from '../components/log/SessionCard'
import SessionDetailSheet from '../components/log/SessionDetailSheet'
import DrinkLogSheet from '../components/log/DrinkLogSheet'
import WeightEditSheet from '../components/log/WeightEditSheet'
import MoodEditSheet from '../components/log/MoodEditSheet'
import OffPeriodEditSheet from '../components/log/OffPeriodEditSheet'
import { GOAL_META } from '../components/goals/GoalsSection'
import { Scale, Droplets, Smile, CalendarOff, Check, X } from 'lucide-react'
import { getMETRange, estimateCalories, getPaceMET, getSwimKcalRange, deriveSessionMetres } from '../lib/stats'
import { goalKindLabel, describeAchievedBy } from '../lib/goals'
import { moodLabel } from '../lib/mood'
import { periodLength, periodNote, periodTitle } from '../lib/offPeriods'
import { localIso, localToday, dayHeading } from '../lib/dates'

// ---------------------------------------------------------------------------
// Date grouping helpers
// ---------------------------------------------------------------------------

var barlow = { fontFamily: "'Barlow Condensed', sans-serif" }

// Compute cardio kcal dynamically when not stored on session
function enrichCardioKcal(session, weightEntries, profileWeight) {
  if (session.type !== 'cardio') return session
  if (session.cardioKcalLow && session.cardioKcalHigh) return session
  var metres = deriveSessionMetres(session)
  var weightKg = null
  var sorted = (weightEntries || []).slice().sort(function (a, b) {
    return b.date > a.date ? 1 : -1
  })
  for (var i = 0; i < sorted.length; i++) {
    if (sorted[i].date <= session.date) { weightKg = sorted[i].weight; break }
  }
  if (!weightKg && profileWeight) weightKg = profileWeight
  if (!weightKg) return session
  if (session.cardioActivity === 'swim' && metres) {
    var swimKcal = getSwimKcalRange(session.cardioStrokeType || null, metres, weightKg)
    if (!swimKcal) return session
    return Object.assign({}, session, { cardioKcalLow: swimKcal.low, cardioKcalHigh: swimKcal.high })
  }
  if (!session.cardioDurationMins || !session.difficulty) return session
  var metRange = metres
    ? getPaceMET(session.cardioActivity, null, metres, session.cardioDurationMins)
    : getMETRange(session.cardioActivity, null, session.difficulty)
  if (!metRange) return session
  var kcal = estimateCalories(metRange, weightKg, session.cardioDurationMins)
  return Object.assign({}, session, { cardioKcalLow: kcal.low, cardioKcalHigh: kcal.high })
}

function todayStr() {
  return localToday()
}

function yesterdayStr() {
  var d = new Date()
  d.setDate(d.getDate() - 1)
  return localIso(d)
}

function groupLabel(dateStr) {
  var today     = todayStr()
  var yesterday = yesterdayStr()
  if (dateStr === today)     return 'Today'
  if (dateStr === yesterday) return 'Yesterday'
  try {
    return dayHeading(dateStr, today)
  } catch {
    return dateStr
  }
}

var DRINK_TYPE_LABELS = { beer_cider: 'Beer/Cider', wine: 'Wine', spirit: 'Spirit', other: 'Other' }

/**
 * Group items by date. Each item must have a .date string.
 * Items are tagged with ._kind = 'session' | 'weight' | 'drink' | 'mood' | 'off' | 'goal'.
 * Returns [ { label, date, items[] }, ... ] newest-first.
 *
 * Achieved goals sit in the feed on the day of the evidence that achieved them
 * (the send's date for a send goal), so "Goal achieved — Send a 6a" lands
 * beside the session that did it rather than the day the app noticed
 * (2026-09-13, Ben: the achievement belongs in History, not only in Plan).
 *
 * An off period is one row, on the day it began, however long it ran (BTL-B198).
 */
function groupByDate(sessions, weightEntries, drinkEntries, moods, offPeriods, achievedGoals) {
  var all = []
  sessions.forEach(function (s) {
    all.push(Object.assign({}, s, { _kind: 'session', _sortKey: s.createdAt || s.date }))
  })
  weightEntries.forEach(function (w) {
    all.push(Object.assign({}, w, { _kind: 'weight', _sortKey: w.date }))
  })
  ;(drinkEntries || []).forEach(function (d) {
    all.push(Object.assign({}, d, { _kind: 'drink', _sortKey: d.createdAt || d.date }))
  })
  moods.forEach(function (m) {
    all.push(Object.assign({}, m, { _kind: 'mood', _sortKey: m.date }))
  })
  offPeriods.forEach(function (p) {
    all.push(Object.assign({}, p, { _kind: 'off', date: p.start, _sortKey: p.createdAt || p.start }))
  })
  ;(achievedGoals || []).forEach(function (g) {
    if (!g.achievedDate) return
    // Sort key past any session's createdAt, so the achievement reads after
    // the session that earned it on the same day.
    all.push(Object.assign({}, g, { _kind: 'goal', date: g.achievedDate, _sortKey: g.achievedDate + 'T99' }))
  })

  // Sort newest-first by date, then by createdAt/sortKey as tiebreaker
  all.sort(function (a, b) {
    if (b.date !== a.date) return b.date > a.date ? 1 : -1
    return b._sortKey > a._sortKey ? 1 : -1
  })

  var groups = []
  var map    = {}
  all.forEach(function (item) {
    var key = item.date
    if (!map[key]) {
      var group = { label: groupLabel(key), date: key, items: [] }
      groups.push(group)
      map[key] = group
    }
    map[key].items.push(item)
  })
  return groups
}

// ---------------------------------------------------------------------------
// WeightRow — small inline weight entry with edit
// ---------------------------------------------------------------------------

function WeightRow({ entry, onEdit }) {
  return (
    <div
      className="flex items-center gap-2 px-3 py-1.5 cursor-pointer hover:bg-[#f8f9fc] transition-colors border-t border-[#f0f1f5]"
      onClick={function () { onEdit(entry) }}
    >
      <Scale size={12} className="text-[#7a8299] shrink-0" />
      <span className="text-[12px] text-[#6b7189] flex-1">Weigh-in</span>
      <span className="text-[13px] font-bold text-[#1a1d2e]" style={barlow}>{entry.weight} kg</span>
    </div>
  )
}

// ---------------------------------------------------------------------------
// DrinkRow — small inline drink entry with edit + delete
// ---------------------------------------------------------------------------

function DrinkRow({ entry, onEdit }) {
  var uColor = entry.units <= 2 ? '#2a9d5c' : entry.units <= 6 ? '#d97706' : '#ef4444'
  var label  = DRINK_TYPE_LABELS[entry.type] || entry.type
  if (entry.label) label += ' · ' + entry.label

  return (
    <div
      className="flex flex-col px-3 py-1.5 cursor-pointer hover:bg-[#f8f9fc] transition-colors border-t border-[#f0f1f5]"
      onClick={function () { onEdit(entry) }}
    >
      <div className="flex items-center gap-2">
        <Droplets size={12} style={{ color: '#2a9d5c' }} className="shrink-0" />
        <span className="text-[12px] text-[#6b7189] flex-1">
          {entry.quantity !== 1 ? entry.quantity + '× ' : ''}{label}
        </span>
        <span className="text-[13px] font-bold" style={{ ...barlow, color: uColor }}>{entry.units} units</span>
        {entry.kcal > 0 && (
          <span className="text-[12px] text-[#7a8299]" style={barlow}>~{entry.kcal} kcal</span>
        )}
      </div>
      {entry.note && (
        <p className="text-[12px] text-[#7a8299] truncate italic mt-0.5 ml-5">{entry.note}</p>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// MoodRow — one day's mood, tapped to correct it like a weigh-in
// ---------------------------------------------------------------------------

function MoodRow({ entry, onEdit }) {
  return (
    <div
      className="flex items-center gap-2 px-3 py-1.5 cursor-pointer hover:bg-[#f8f9fc] transition-colors border-t border-[#f0f1f5]"
      onClick={function () { onEdit(entry) }}
    >
      <Smile size={12} className="text-[#7a8299] shrink-0" />
      <span className="text-[12px] text-[#6b7189] flex-1">Mood</span>
      <span className="text-[13px] font-bold text-[#1a1d2e]" style={barlow}>{entry.score} · {moodLabel(entry.score)}</span>
    </div>
  )
}

// ---------------------------------------------------------------------------
// OffRow — an off period, on the day it began, tapped to change it
// ---------------------------------------------------------------------------

function OffRow({ period, detail, onEdit }) {
  var note = periodNote(period, detail)
  return (
    <div
      className="flex flex-col px-3 py-1.5 cursor-pointer hover:bg-[#f8f9fc] transition-colors border-t border-[#f0f1f5]"
      onClick={function () { onEdit(period.id) }}
    >
      <div className="flex items-center gap-2">
        <CalendarOff size={12} className="text-[#7a8299] shrink-0" />
        <span className="text-[12px] text-[#6b7189] flex-1">{periodTitle(period, detail)}</span>
        <span className="text-[13px] font-bold text-[#1a1d2e]" style={barlow}>{periodLength(period, localToday())}</span>
      </div>
      {note && <p className="text-[12px] text-[#7a8299] truncate italic mt-0.5 ml-5">{note}</p>}
    </div>
  )
}

// ---------------------------------------------------------------------------
// GoalRow — an achieved goal, on the day it was achieved. The row is the goal:
// removing it deletes the goal, the same as the X on Plan › Goals › Achieved.
// Two taps — the first turns the X into "Remove?", the second removes — so a
// stray tap on a feed row cannot lose a goal (2026-09-13, Ben: a rogue 6b+
// row he could not get rid of; the only delete was an 11px X on another tab
// whose confirm step gave no sign it had been tapped).
// ---------------------------------------------------------------------------

function GoalRow({ goal, confirming, onRemove }) {
  var meta  = GOAL_META[goal.type] || GOAL_META.boulder_grade
  var Icon  = meta.Icon
  var title = goalKindLabel(goal) || (meta.label + ' ' + String(goal.target) + (goal.unit ? ' ' + goal.unit : ''))
  var how   = describeAchievedBy(goal)
  return (
    <div className="flex items-center gap-2 pl-3 pr-1 py-1 border-t border-[#f0f1f5]" style={{ background: '#edfaf2' }}>
      <Check size={12} style={{ color: '#2a9d5c' }} className="shrink-0" />
      <Icon size={12} style={{ color: meta.color }} className="shrink-0" />
      <span className="text-[12px] flex-1 min-w-0 truncate" style={{ color: '#1f7a46' }}>
        Goal achieved · <span className="font-bold" style={barlow}>{title}</span>
      </span>
      {how && !confirming && (
        <span className="text-[12px] shrink-0" style={{ ...barlow, color: '#2a9d5c' }}>{how}</span>
      )}
      <button
        onClick={function (e) { e.stopPropagation(); onRemove(goal.id) }}
        className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-[12px] font-bold shrink-0 transition-colors"
        style={confirming
          ? { ...barlow, background: '#e11d48', color: '#fff' }
          : { ...barlow, color: '#8fa89a' }
        }
        aria-label={confirming ? 'Confirm remove goal' : 'Remove goal'}
      >
        {confirming ? 'Remove?' : <X size={13} />}
      </button>
    </div>
  )
}

// ---------------------------------------------------------------------------
// History page
// ---------------------------------------------------------------------------

export default function History({ user }) {
  var { sessions } = useSessions()
  var { catchUpClosed } = useCompetitions(user ? user.uid : null)

  // A comp closed since this phone last looked: its placing and final card
  // land here, without the climber reopening the comp (comps step 5).
  useEffect(function () { catchUpClosed() }, [user && user.uid]) // eslint-disable-line react-hooks/exhaustive-deps
  var { entries: weightEntries, deleteEntry } = useWeightLog()
  var { entries: drinkEntries, deleteEntry: deleteDrink } = useDrinkLog()
  var { log: moods } = useMood()
  var { periods: offPeriods, details: offDetails } = useOffPeriods()
  var { profile } = useProfile()
  var { goals, deleteGoal } = useGoals()
  var profileWeight = profile && profile.weightKg ? profile.weightKg : null
  var [selected,       setSelected]       = useState(null)
  var [editingWeight,  setEditingWeight]  = useState(null)
  var [editingDrink,   setEditingDrink]   = useState(null)
  var [editingMood,    setEditingMood]    = useState(null)
  var [editingOff,     setEditingOff]     = useState(null)   // a period's id
  var [confirmGoalId,  setConfirmGoalId]  = useState(null)

  // Same two-tap shape as Plan › Goals: first tap arms, second tap within
  // three seconds deletes, otherwise it disarms itself.
  function removeGoal(id) {
    if (confirmGoalId === id) {
      deleteGoal(id)
      setConfirmGoalId(null)
      return
    }
    setConfirmGoalId(id)
    setTimeout(function () {
      setConfirmGoalId(function (cur) { return cur === id ? null : cur })
    }, 3000)
  }

  var achievedGoals = (goals || []).filter(function (g) { return g.achieved })
  var groups   = groupByDate(sessions, weightEntries, drinkEntries, moods, offPeriods, achievedGoals)
  var hasItems = sessions.length > 0 || weightEntries.length > 0 || drinkEntries.length > 0 || moods.length > 0 || offPeriods.length > 0 || achievedGoals.length > 0

  return (
    <div className="flex flex-col min-h-full pb-8">
      {/* Empty state */}
      {!hasItems && (
        <div className="flex-1 flex flex-col items-center justify-center px-8 text-center gap-2 pt-16">
          <p className="text-[#1a1d2e] font-semibold text-base">No sessions yet</p>
          <p className="text-sm text-[#6b7189]">Log your first session from the Log tab.</p>
        </div>
      )}

      {/* The all-time total, which left the top of the Dashboard (BTL-B186) */}
      {sessions.length > 0 && (
        <p className="px-4 pt-3 pb-3 text-[12px] font-bold text-[#6b7189]" style={barlow}>
          {sessions.length} session{sessions.length !== 1 ? 's' : ''} logged
        </p>
      )}

      {/* Grouped feed */}
      {groups.map(function (group) {
        var sessionItems = group.items.filter(function (i) { return i._kind === 'session' })
        var weightItems  = group.items.filter(function (i) { return i._kind === 'weight' })
        var drinkItems   = group.items.filter(function (i) { return i._kind === 'drink' })
        var moodItems    = group.items.filter(function (i) { return i._kind === 'mood' })
        var offItems     = group.items.filter(function (i) { return i._kind === 'off' })
        var goalItems    = group.items.filter(function (i) { return i._kind === 'goal' })

        return (
          <div key={group.date} className="mb-4">
            {/* Date heading */}
            <div className="px-4 pb-1.5">
              <p
                className="text-xs font-bold text-[#3d4258] uppercase tracking-widest"
                style={barlow}
              >
                {group.label}
              </p>
            </div>

            {/* Session cards + weight rows in one card */}
            <div className="bg-white rounded-2xl mx-4 overflow-hidden border border-[#e5e7ef] shadow-[0_1px_3px_rgba(26,29,46,0.06)]">
              {sessionItems.map(function (session) {
                var enriched = enrichCardioKcal(session, weightEntries, profileWeight)
                return (
                  <SessionCard
                    key={session.id}
                    session={enriched}
                    onClick={function () { setSelected(session) }}
                  />
                )
              })}
              {weightItems.map(function (w) {
                return (
                  <WeightRow
                    key={w.id}
                    entry={w}
                    onEdit={setEditingWeight}
                  />
                )
              })}
              {drinkItems.map(function (d) {
                return (
                  <DrinkRow
                    key={d.id}
                    entry={d}
                    onEdit={setEditingDrink}
                  />
                )
              })}
              {moodItems.map(function (m) {
                return <MoodRow key={'mood-' + m.date} entry={m} onEdit={setEditingMood} />
              })}
              {offItems.map(function (p) {
                return <OffRow key={'off-' + p.id} period={p} detail={offDetails[p.id]} onEdit={setEditingOff} />
              })}
              {goalItems.map(function (g) {
                return (
                  <GoalRow
                    key={'goal-' + g.id}
                    goal={g}
                    confirming={confirmGoalId === g.id}
                    onRemove={removeGoal}
                  />
                )
              })}
            </div>
          </div>
        )
      })}

      {/* Weight edit sheet */}
      <WeightEditSheet
        open={editingWeight !== null}
        initialEntry={editingWeight}
        onClose={function () { setEditingWeight(null) }}
        onSaved={function () { setEditingWeight(null) }}
        onDelete={deleteEntry}
      />

      {editingMood && (
        <MoodEditSheet entry={editingMood} onClose={function () { setEditingMood(null) }} />
      )}

      {offPeriods.filter(function (p) { return p.id === editingOff }).map(function (p) {
        return <OffPeriodEditSheet key={p.id} period={p} onClose={function () { setEditingOff(null) }} />
      })}

      {/* Detail sheet */}
      <SessionDetailSheet
        session={selected}
        open={selected !== null}
        onClose={function () { setSelected(null) }}
      />

      {/* Drink edit sheet */}
      <DrinkLogSheet
        open={editingDrink !== null}
        initialEntry={editingDrink}
        onClose={function () { setEditingDrink(null) }}
        onSaved={function () { setEditingDrink(null) }}
        onDelete={deleteDrink}
      />
    </div>
  )
}
