import { useState, useMemo, useRef, useLayoutEffect } from 'react'
import { Mountain, MountainSnow, GripVertical, Check } from 'lucide-react'
import {
  DndContext, closestCenter,
  PointerSensor, TouchSensor,
  useSensor, useSensors,
} from '@dnd-kit/core'
import {
  SortableContext, verticalListSortingStrategy,
  useSortable, arrayMove,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import useSessions from '../hooks/useSessions'
import useProfile from '../hooks/useProfile'
import useWeightLog from '../hooks/useWeightLog'
import useSchedule from '../hooks/useSchedule'
import useGoals from '../hooks/useGoals'
import useDrinkLog from '../hooks/useDrinkLog'
import useWeekScores from '../hooks/useWeekScores'
import { useData } from '../App'
import { calcDisciplineStats, filterSessionsByDays, isGradeAtLeast } from '../lib/stats'
import { pyramidForGoal, pyramidShapeFor, describePyramidBasis } from '../lib/pyramid'
import { currentReading, impliedGradeTarget, lastClimbedOn, daysSinceDate, GRADE_WINDOW_DAYS } from '../lib/goals'
import { readGradeGoal } from '../lib/pyramidForecast'
import { barlow } from '../lib/utils'
import QuickStats        from '../components/dashboard/QuickStats'
import ActivityCalendar  from '../components/dashboard/ActivityCalendar'
import WeightCard        from '../components/dashboard/WeightCard'
import ScheduleNotice    from '../components/dashboard/ScheduleNotice'
import ContinueNotice    from '../components/dashboard/ContinueNotice'
import CoachTip          from '../components/dashboard/CoachTip'
import LevelCard, { V_GRADES_DASH, FRENCH_GRADES_DASH } from '../components/dashboard/LevelCard'
import AlcoholFreeCard   from '../components/dashboard/AlcoholFreeCard'
import CardioStatsCard   from '../components/dashboard/CardioStatsCard'
import ShameometerCard   from '../components/dashboard/ShameometerCard'
import WidgetPicker from '../components/dashboard/WidgetPicker'

const DEFAULT_ORDER = ['shameometer', 'cardioStats', 'boulderLevel', 'ropeLevel', 'alcoholFree', 'coachTip', 'weight', 'activityCalendar']

function SortableWidget({ id, editMode, children }) {
  const {
    attributes, listeners,
    setNodeRef, setActivatorNodeRef,
    transform, transition, isDragging,
  } = useSortable({ id })

  // Several widgets render nothing when they have no data to show — no gym
  // sessions, no Groq key, no logged weight, no climbs at a grade. The sortable
  // chrome around them doesn't know that, so it used to leave a blank card in
  // edit mode carrying a drag handle and nothing else. Measure the rendered
  // output instead of predicting it: CoachTip can also come back empty after an
  // async fetch, which no data check in Dashboard could anticipate.
  const contentRef = useRef(null)
  const [isEmpty, setIsEmpty] = useState(false)
  useLayoutEffect(() => {
    const el = contentRef.current
    if (!el) return
    const check = () => setIsEmpty(el.childElementCount === 0)
    check()
    // CoachTip fills in after an async fetch, so a mount-time check alone would
    // leave it hidden once its tip arrives.
    const observer = new MutationObserver(check)
    observer.observe(el, { childList: true })
    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={setNodeRef}
      style={{
        // Translate, not Transform: CSS.Transform includes dnd-kit's scaleX/scaleY,
        // which stretches a dragged card toward its neighbours' dimensions. With
        // cards this different in height (the alcohol card against the gym card)
        // that reads as the widget changing shape while you slide it.
        transform: CSS.Translate.toString(transform),
        transition,
        opacity: isDragging ? 0.45 : 1,
        position: 'relative',
        display: isEmpty ? 'none' : undefined,
      }}
    >
      <div ref={contentRef}>{children}</div>
      {editMode && (
        <div
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          className="absolute right-6 top-1/2 -translate-y-1/2 z-10 p-2"
          style={{ touchAction: 'none', cursor: 'grab' }}
        >
          <GripVertical size={16} style={{ color: '#bbbcc8' }} />
        </div>
      )}
    </div>
  )
}

/**
 * The pyramid reading for one climbing goal, with the three sentences that go
 * under it. Module scope, not a closure over `sessions` — inside the component
 * it would be a new function on every render and so a dependency the goal memos
 * could never satisfy.
 */
function readPyramid(sessions, goal, goalType) {
  const shape = pyramidShapeFor(goalType)
  if (!shape) return null

  // With no goal set the card still shows a pyramid, for the grade you would
  // naturally be building toward: one rung above the base, or above the
  // project if there is no base yet (2026-09-13, Ben: "nice extra data"). The
  // reading is identical to a goal's; only the deadline is missing, so the
  // dots are not drawn and the header says the target is implied. The rule
  // lives in `impliedGradeTarget` because the public profile publishes the
  // same pyramid (2026-09-18) — a friend sees the one you see.
  let target = goal ? goal.target : null
  if (!target) {
    target = impliedGradeTarget(goalType, currentReading(goalType, sessions))
    if (!target) return null
  }

  const out = pyramidForGoal({ goalType, targetGrade: target, sessions })
  if (!out) return null

  // The deadline lives here and nowhere else on this card. Readiness is a
  // measurement of what exists, so "Base forming" reads the same whether the
  // goal is due tomorrow or in a year -- correctly, but on its own that made the
  // card look deaf to the date. The projection is the part that answers it: the
  // same pyramid against two deadlines gives two margins.
  // The same call Plan > Goals and the goal sheet make, so the dots cannot
  // disagree between screens.
  const g = readGradeGoal({
    pyramid:     out.pyramid,
    readiness:   out.readiness,
    sessions:    sessions,
    system:      shape.system,
    disciplines: shape.disciplines,
    targetGrade: target,
    kind:        goal ? goal.kind : null,
    deadlineIso: goal ? (goal.targetDate || null) : null,
  })

  // The chart, the one forecast line and the mark. The evidence, the gap, the
  // steps and the what-if are the goal card's, in Plan › Goals (2026-09-13).
  return {
    target:       target,
    implied:      !goal,
    readiness:    out.readiness,
    basis:        describePyramidBasis(out.pyramid),
    forecast:     g.forecast,
    forecastLine: g.forecastLine,
    mark:         g.mark,
  }
}

export default function Dashboard() {
  const { data }     = useData()
  const { sessions } = useSessions()
  const { profile, saveProfile }  = useProfile()
  const { entries: weightEntries }   = useWeightLog()
  const { entries: scheduleEntries } = useSchedule()
  const { goals }    = useGoals()
  const { entries: drinkEntries } = useDrinkLog()
  const { entries: weekScores }   = useWeekScores()
  const apiKey   = data.groqKey || ''
  const [editMode, setEditMode] = useState(false)

  const prefs      = (profile && profile.dashWidgets) || {}
  const showWidget = (key) => prefs[key] !== false

  const orderedKeys = useMemo(() => {
    const stored = profile && profile.widgetOrder
    if (!stored || !Array.isArray(stored)) return DEFAULT_ORDER
    const filtered = stored.filter(k => DEFAULT_ORDER.includes(k))
    const missing  = DEFAULT_ORDER.filter(k => !filtered.includes(k))
    return [...filtered, ...missing]
  }, [profile])

  const visibleKeys = orderedKeys.filter(key => showWidget(key))

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor,   { activationConstraint: { delay: 150, tolerance: 5 } }),
  )

  const recent90 = useMemo(() => filterSessionsByDays(sessions, 90), [sessions])

  const boulderPeak    = useMemo(() => calcDisciplineStats(sessions, ['boulder'],         V_GRADES_DASH,      'v'),      [sessions])
  const boulderCurrent = useMemo(() => calcDisciplineStats(recent90, ['boulder'],         V_GRADES_DASH,      'v'),      [recent90])
  const ropePeak       = useMemo(() => calcDisciplineStats(sessions, ['lead', 'toprope'], FRENCH_GRADES_DASH, 'french'), [sessions])
  const ropeCurrent    = useMemo(() => calcDisciplineStats(recent90, ['lead', 'toprope'], FRENCH_GRADES_DASH, 'french'), [recent90])

  const profileWeight = profile?.weightKg || null

  // Training frequency, for the maintenance estimate behind a weight goal's
  // achievability score. Measured rather than asked: an activity dropdown is a
  // question nobody answers honestly, and the log already knows.
  const sessionsPerWeek = useMemo(
    () => Math.round((filterSessionsByDays(sessions, 30).length / (30 / 7)) * 10) / 10,
    [sessions]
  )

  // A brand-new account used to be greeted by "10 VERY POOR — A week you would
  // rather not discuss" and a year-long alcohol-free streak (2026-10-11). The
  // Shameometer has something to say about an empty *week*, not an empty *log*,
  // and the alcohol card has nothing to count until a drink has been logged.
  const logEmpty = sessions.length === 0 && drinkEntries.length === 0
    && (scheduleEntries || []).length === 0 && (weekScores || []).length === 0

  const boulderGoal = (goals || []).find(g => !g.achieved && g.type === 'boulder_grade') || null
  const ropeGoal    = (goals || []).find(g => !g.achieved && g.type === 'rope_grade')    || null

  // Sends at or above the goal grade, over the pyramid's window — the one
  // window every grade reading uses since 2026-09-13. This was the last 90-day
  // count left on a climbing surface.
  const recentGoalWindow = useMemo(() => filterSessionsByDays(sessions, GRADE_WINDOW_DAYS), [sessions])

  const boulderGoalSends = useMemo(() => {
    if (!boulderGoal) return 0
    return recentGoalWindow.reduce((n, s) =>
      n + (s.climbs || []).filter(c =>
        c.discipline === 'boulder' && isGradeAtLeast(c.grade, boulderGoal.target, 'v') &&
        (c.outcome === 'sent' || c.outcome === 'flashed')
      ).length, 0)
  }, [recentGoalWindow, boulderGoal?.target])

  const ropeGoalSends = useMemo(() => {
    if (!ropeGoal) return 0
    return recentGoalWindow.reduce((n, s) =>
      n + (s.climbs || []).filter(c =>
        (c.discipline === 'lead' || c.discipline === 'toprope') && isGradeAtLeast(c.grade, ropeGoal.target, 'french') &&
        (c.outcome === 'sent' || c.outcome === 'flashed')
      ).length, 0)
  }, [recentGoalWindow, ropeGoal?.target])

  // How much of the base under each climbing goal actually exists, from the
  // grade pyramid. Computed here rather than in LevelCard for the same reason
  // `goalSends` is: the card is handed its numbers and stays a renderer, and
  // building the pyramid walks the climb log, so it memoises against `sessions`
  // instead of re-running whenever a widget above it re-renders.
  //
  // The mark rides the goal line, and the tiers and their sentences go in the
  // widget body beside the grade bars — the same pyramid Plan › Goals draws,
  // from the same call, so the two screens cannot disagree about a goal.
  const boulderAchievability = useMemo(
    () => readPyramid(sessions, boulderGoal, 'boulder_grade'),
    [sessions, boulderGoal]
  )

  const ropeAchievability = useMemo(
    () => readPyramid(sessions, ropeGoal, 'rope_grade'),
    [sessions, ropeGoal]
  )

  // What grade you currently are, for the level cards — the same reader Plan ›
  // Goals uses, so the two screens cannot disagree. Independent of any goal:
  // the card shows a reading whether or not a goal exists.
  const boulderReading = useMemo(() => currentReading('boulder_grade', sessions), [sessions])
  const ropeReading    = useMemo(() => currentReading('rope_grade', sessions), [sessions])
  // Days since the last session in each discipline — the right-hand end of the
  // level card's Base · Best · Flash line, so a quiet discipline reads as quiet.
  const boulderDaysAgo = useMemo(() => daysSinceDate(lastClimbedOn('boulder_grade', sessions)), [sessions])
  const ropeDaysAgo    = useMemo(() => daysSinceDate(lastClimbedOn('rope_grade', sessions)), [sessions])

  function handleDragEnd({ active, over }) {
    if (!over || active.id === over.id) return
    const oldVis = visibleKeys.indexOf(active.id)
    const newVis = visibleKeys.indexOf(over.id)
    if (oldVis === -1 || newVis === -1) return
    const newVisOrder = arrayMove(visibleKeys, oldVis, newVis)
    // Rebuild full order, preserving hidden widget positions
    var vi = 0
    var newOrder = orderedKeys.map(k => showWidget(k) ? newVisOrder[vi++] : k)
    saveProfile({ widgetOrder: newOrder })
  }

  function renderWidget(key, editMode) {
    switch (key) {
      case 'cardioStats':  return <CardioStatsCard sessions={sessions} weightEntries={weightEntries} profileWeight={profileWeight} goals={goals} editMode={editMode} />
      case 'boulderLevel': return (
        <LevelCard label="Boulder" peakStats={boulderPeak} currentStats={boulderCurrent} gradeSystem="v"
          icon={Mountain} accent="#c0622a"
          goal={boulderGoal} goalSends={boulderGoalSends} achievability={boulderAchievability}
          reading={boulderReading} daysAgo={boulderDaysAgo}
          widgetKey="boulderLevel" editMode={editMode}
        />
      )
      case 'ropeLevel': return (
        <LevelCard label="Rope" peakStats={ropePeak} currentStats={ropeCurrent} gradeSystem="french"
          icon={MountainSnow} accent="#4f7ef8"
          goal={ropeGoal} goalSends={ropeGoalSends} achievability={ropeAchievability}
          reading={ropeReading} daysAgo={ropeDaysAgo}
          widgetKey="ropeLevel" editMode={editMode}
        />
      )
      case 'shameometer': return logEmpty ? null : <ShameometerCard sessions={sessions} scheduleEntries={scheduleEntries} drinkEntries={drinkEntries} editMode={editMode} />
      case 'alcoholFree': return drinkEntries.length === 0 ? null : <AlcoholFreeCard drinkEntries={drinkEntries} editMode={editMode} />
      case 'coachTip':    return <CoachTip sessions={sessions} profile={profile} apiKey={apiKey} goals={goals} weightLog={weightEntries} />
      case 'weight':      return <WeightCard profile={profile} weightEntries={weightEntries} goals={goals} sessionsPerWeek={sessionsPerWeek} editMode={editMode} />
      case 'activityCalendar': return (
        <ActivityCalendar sessions={sessions} scheduleEntries={scheduleEntries} drinkLog={drinkEntries} editMode={editMode} />
      )
      default: return null
    }
  }

  return (
    // The Dashboard sits on a light grey so its white cards stand apart (Ben,
    // 2026-12-03: "white on white seems almost bleached"). This page only for
    // now — elsewhere `#f4f5f9`, a shade off this, is the fill of tabs and idle buttons, which
    // would vanish on it (BTL-B166).
    <div className="flex flex-col min-h-full pb-8 gap-4 pt-4 bg-[#eceef3]">
      <ContinueNotice sessions={sessions} />
      <QuickStats sessions={sessions} />
      <ScheduleNotice scheduleEntries={scheduleEntries} />

      {sessions.length === 0 && (
        <div className="px-4 text-center pt-2">
          <p className="text-sm text-[#7a8299]">Start logging sessions to see your stats here.</p>
        </div>
      )}

      <div className="flex flex-col gap-4">
        {editMode ? (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={visibleKeys} strategy={verticalListSortingStrategy}>
              {visibleKeys.map(key => (
                <SortableWidget key={key} id={key} editMode={true}>
                  {renderWidget(key, true)}
                </SortableWidget>
              ))}
            </SortableContext>
          </DndContext>
        ) : (
          // `empty:hidden`: a widget that renders nothing (no cardio, no weight, no
          // key for the coach tip) leaves an empty wrapper, and seven of those with
          // a 16px gap each was a quarter of a screen of white on an empty log.
          visibleKeys.map(key => {
            const widget = renderWidget(key, false)
            return widget ? <div key={key} className="empty:hidden">{widget}</div> : null
          })
        )}
      </div>

      {editMode && <WidgetPicker />}

      <div className="flex justify-center">
        <button
          onClick={() => setEditMode(e => !e)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-bold transition-colors border"
          style={{ background: editMode ? '#edfaf2' : '#ffffff', borderColor: editMode ? '#bfe8cf' : '#e5e7ef', color: editMode ? '#2a9d5c' : '#6b7189', ...barlow }}
        >
          {editMode ? <><Check size={12} /> Done</> : <><GripVertical size={12} /> Edit layout</>}
        </button>
      </div>

      <p className="text-[11px] text-[#7a8299] text-center pb-2" style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>
        Choose and reorder widgets with Edit layout
      </p>
    </div>
  )
}
