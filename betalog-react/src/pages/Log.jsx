import { useState, useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Search, Youtube, Trash2 } from 'lucide-react'
import useExercises from '../hooks/useExercises'
import useRoutines from '../hooks/useRoutines'
import useHangRoutines from '../hooks/useHangRoutines'
import useProfile from '../hooks/useProfile'
import useWeightLog from '../hooks/useWeightLog'
import useDrinkLog from '../hooks/useDrinkLog'
import GymLogSheet from '../components/log/GymLogSheet'
import ClimbLogger from '../components/log/ClimbLogger'
import ContinueSessionCard from '../components/log/ContinueSessionCard'
import RecapSheet from '../components/log/RecapSheet'
import useSessions from '../hooks/useSessions'
import { openClimbSession, openGymSession, finishPatch, sessionVenue, sessionDayLabel, lastClimbDiscipline } from '../lib/sessions'
import { CLIMB_ENTRY_ID } from '../lib/reminders'
import { routineSeconds } from '../lib/hangTimer'
import HangboardTimer from '../components/log/HangboardTimer'
import CardioLogSheet from '../components/log/CardioLogSheet'
import DrinkLogSheet from '../components/log/DrinkLogSheet'
import OffPeriodsCard from '../components/log/OffPeriodsCard'
import MoodCard from '../components/log/MoodCard'
import { MOOD_ENTRY_ID } from '../lib/mood'
import { FINGERS_OPTS, GRIP_TYPE_OPTS, EDGE_OPTS, DEFAULT_EDGE, gripDisplayName, defaultGrip, HANG_WEIGHT } from '../components/routines/HangRoutineModal'
import NumericStepper from '../components/ui/NumericStepper'
import { localToday } from '../lib/dates'

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const CATEGORIES = [
  { value: 'all',       label: 'All' },
  { value: 'chest',     label: 'Chest' },
  { value: 'back',      label: 'Back' },
  { value: 'shoulders', label: 'Shoulders' },
  { value: 'arms',      label: 'Arms' },
  { value: 'legs',      label: 'Legs' },
  { value: 'core',      label: 'Core' },
  { value: 'mobility',  label: 'Mobility' },
  { value: 'cardio',    label: 'Cardio' },
  { value: 'other',     label: 'Other' },
]

const PATTERN_META = {
  push:      { label: 'Push',     bg: '#eef1ff', color: '#4f7ef8' },
  pull:      { label: 'Pull',     bg: '#fff4ec', color: '#d4742a' },
  hinge:     { label: 'Hinge',    bg: '#edfaf2', color: '#2a9d5c' },
  squat:     { label: 'Squat',    bg: '#f5eeff', color: '#8b5cf6' },
  carry:     { label: 'Carry',    bg: '#fffbeb', color: '#d97706' },
  rotation:  { label: 'Rotation', bg: '#ecfeff', color: '#0891b2' },
  isometric: { label: 'Iso',      bg: '#fff1f2', color: '#e11d48' },
}

const CATEGORY_COLOR = {
  chest:     '#4f7ef8',
  back:      '#d4742a',
  shoulders: '#8b5cf6',
  arms:      '#2a9d5c',
  legs:      '#e11d48',
  core:      '#0891b2',
  mobility:  '#d97706',
  cardio:    '#dc2626',
  other:     '#7a8299',
}

// ---------------------------------------------------------------------------
// Shared chip component
// ---------------------------------------------------------------------------

function FilterChip({ active, onClick, children }) {
  return (
    <button
      onClick={onClick}
      className="shrink-0 px-3 py-1 rounded-full text-xs font-bold transition-colors"
      style={
        active
          ? { background: '#4f7ef8', color: '#fff', fontFamily: "'Barlow Condensed', sans-serif" }
          : { background: '#ffffff', boxShadow: 'inset 0 0 0 1px #e5e7ef', color: '#6b7189', fontFamily: "'Barlow Condensed', sans-serif" }
      }
    >
      {children}
    </button>
  )
}

// ---------------------------------------------------------------------------
// Routines tab
// ---------------------------------------------------------------------------

function routineCategorySummary(routine, exerciseMap) {
  var seen = []
  routine.exercises.forEach(function (re) {
    var ex = exerciseMap[re.exerciseId]
    if (ex && ex.category && seen.indexOf(ex.category) === -1) seen.push(ex.category)
  })
  return seen
}

function RoutinesTab({ onLog }) {
  const { exercises } = useExercises()
  const { routines }  = useRoutines()

  var exerciseMap = {}
  exercises.forEach(function (e) { exerciseMap[e.id] = e })

  if (routines.length === 0) {
    return (
      <div className="px-4 pt-6 text-center">
        <p className="text-sm text-[#6b7189]">No routines yet.</p>
        <p className="text-xs text-[#7a8299] mt-1">Build one in the Plan tab first.</p>
      </div>
    )
  }

  return (
    <div className="bg-white rounded-2xl mx-4 overflow-hidden border border-[#e5e7ef] shadow-[0_1px_3px_rgba(26,29,46,0.06)]">
      {routines.map(function (r) {
        var categories = routineCategorySummary(r, exerciseMap)
        return (
          <button
            key={r.id}
            onClick={function () { onLog({ type: 'routine', id: r.id }) }}
            className="w-full flex items-center gap-3 px-4 py-3.5 border-b border-[#f0f1f5] last:border-0 hover:bg-[#f8f9fc] active:bg-[#f0f2ff] transition-colors text-left"
          >
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-[#1a1d2e] truncate" style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: '15px' }}>{r.name}</p>
              {categories.length > 0 ? (
                <p className="text-xs mt-0.5 truncate">
                  {categories.map(function (cat, i) {
                    return (
                      <span key={cat}>
                        {i > 0 && <span className="text-[#d8dae4]"> · </span>}
                        <span style={{ color: CATEGORY_COLOR[cat] ?? '#6b7189' }} className="font-semibold capitalize">{cat}</span>
                      </span>
                    )
                  })}
                  <span className="text-[#7a8299]"> · {r.exercises.length} ex</span>
                </p>
              ) : (
                <p className="text-xs text-[#6b7189] mt-0.5">
                  {r.exercises.length} exercise{r.exercises.length !== 1 ? 's' : ''}
                </p>
              )}
              {r.description ? (
                <p className="text-xs text-[#6b7189] mt-0.5 truncate">{r.description}</p>
              ) : null}
            </div>
            <span
              className="shrink-0 px-2.5 py-1 rounded-lg text-xs font-bold text-white"
              style={{ background: '#4f7ef8', fontFamily: "'Barlow Condensed', sans-serif" }}
            >
              Log
            </span>
          </button>
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Exercises tab
// ---------------------------------------------------------------------------

function ExercisesTab({ onLog }) {
  const { exercises } = useExercises()
  const [category, setCategory] = useState('all')
  const [search, setSearch]     = useState('')

  const filtered = exercises.filter(function (e) {
    const matchCat    = category === 'all' || e.category === category
    const q           = search.toLowerCase()
    const matchSearch = !search ||
      e.name.toLowerCase().includes(q) ||
      (e.movementPattern && e.movementPattern.toLowerCase().includes(q)) ||
      (e.muscles && e.muscles.toLowerCase().includes(q))
    return matchCat && matchSearch
  })

  const sorted = filtered.slice().sort(function (a, b) {
    if (a.isFavourite !== b.isFavourite) return a.isFavourite ? -1 : 1
    return a.name.localeCompare(b.name)
  })

  return (
    <div className="flex flex-col gap-0">
      {/* Search */}
      <div className="px-4 pt-3 pb-2 sticky top-[57px] md:top-[41px] bg-[#eceef3] z-20">
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7a8299]" />
          <input
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#e5e7ef] bg-white text-sm text-[#1a1d2e] placeholder:text-[#bbbcc8] focus:outline-none focus:border-[#4f7ef8] transition-colors"
            placeholder="Search exercises…"
            value={search}
            onChange={function (e) { setSearch(e.target.value) }}
          />
        </div>
      </div>

      {/* Category chips */}
      <div className="flex flex-wrap gap-2 px-4 pt-3 pb-3">
        {CATEGORIES.map(function (c) {
          return (
            <FilterChip key={c.value} active={category === c.value} onClick={function () { setCategory(c.value) }}>
              {c.label}
            </FilterChip>
          )
        })}
      </div>

      {/* List */}
      <div className="bg-white rounded-2xl mx-4 overflow-hidden border border-[#e5e7ef] shadow-[0_1px_3px_rgba(26,29,46,0.06)]">
        {sorted.length === 0 ? (
          <p className="text-sm text-[#6b7189] text-center py-8">
            {search ? 'No exercises match your search.' : 'No exercises in this category.'}
          </p>
        ) : (
          sorted.map(function (e) {
            var pattern = e.movementPattern ? PATTERN_META[e.movementPattern] : null
            var ytUrl = 'https://www.youtube.com/results?search_query=' +
              encodeURIComponent(e.ytSearch || ('how to ' + e.name + ' form tutorial'))
            return (
              <div
                key={e.id}
                className="flex items-center gap-2 px-4 py-3 border-b border-[#f0f1f5] last:border-0"
              >
                {/* Name — tappable to log */}
                <button
                  onClick={function () { onLog({ type: 'exercise', id: e.id }) }}
                  className="flex-1 min-w-0 text-left"
                >
                  <p className="font-semibold text-[#1a1d2e] truncate" style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: '15px' }}>
                    {e.isFavourite && <span className="text-yellow-400 mr-1">★</span>}
                    {e.name}
                  </p>
                  {e.muscles && (
                    <p className="text-xs text-[#6b7189] truncate mt-0.5">{e.muscles}</p>
                  )}
                </button>

                {/* Meta */}
                <div className="flex items-center gap-1.5 shrink-0 text-xs">
                  {pattern && (
                    <span
                      className="font-semibold px-1.5 py-0.5 rounded"
                      style={{ background: pattern.bg, color: pattern.color }}
                    >
                      {pattern.label}
                    </span>
                  )}
                  <span className="text-[#7a8299]">
                    {e.trackingType === 'time'
                      ? e.defaultSets + '×' + e.defaultDuration + 's'
                      : e.defaultSets + '×' + e.defaultReps}
                  </span>
                </div>

                {/* How to — YouTube search */}
                <a
                  href={ytUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={function (ev) { ev.stopPropagation() }}
                  className="shrink-0 p-1.5 rounded-lg transition-colors"
                  style={{ color: '#cc0000' }}
                  title="How to"
                >
                  <Youtube size={16} />
                </a>

                {/* Log badge */}
                <button
                  onClick={function () { onLog({ type: 'exercise', id: e.id }) }}
                  className="shrink-0 px-2.5 py-1 rounded-lg text-xs font-bold text-white"
                  style={{ background: '#4f7ef8', fontFamily: "'Barlow Condensed', sans-serif" }}
                >
                  Log
                </button>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// HangMode — Routines sub-tab + Free Hang sub-tab
// ---------------------------------------------------------------------------

const HANG_TABS = [
  { key: 'free-hang', label: 'Free Hang' },
  { key: 'routines',  label: 'Routines' },
]

function FreeHangSetup({ onStart }) {
  const [fingers,    setFingers]    = useState('4 Finger')
  const [gripType,   setGripType]   = useState('half-crimp')
  const [edgeSize,   setEdgeSize]   = useState(DEFAULT_EDGE)
  const [activeSecs, setActiveSecs] = useState(10)
  const [restSecs,   setRestSecs]   = useState(5)
  const [sets,       setSets]       = useState(3)
  const [reps,       setReps]       = useState(6)
  const [weight,     setWeight]     = useState(0)

  var selectCls = 'w-full px-2 py-2.5 rounded-xl border border-[#e5e7ef] text-sm text-[#1a1d2e] bg-white focus:outline-none focus:border-[#8b5cf6] appearance-none transition-colors'
  var labelCls = 'text-[12px] font-bold text-[#6b7189] uppercase tracking-wide mb-1.5'

  function handleGo() {
    var grip = defaultGrip()
    grip.fingers    = fingers
    grip.gripType   = gripType
    grip.grip       = gripType
    grip.edgeSize   = edgeSize
    grip.gripName   = gripDisplayName(fingers, gripType, edgeSize)
    grip.activeSecs = activeSecs
    grip.restSecs   = restSecs
    grip.sets       = sets
    grip.reps       = reps
    grip.weightKg   = weight
    grip.weightMode = weight < 0 ? 'assisted' : weight > 0 ? 'added' : 'bodyweight'

    var freeRoutine = {
      id:        null,
      name:      'Free Hang',
      type:      'hangboard',
      exercises: [],
      grips:     [grip],
    }
    onStart(freeRoutine)
  }

  return (
    <div className="mx-4 bg-white rounded-2xl border border-[#e5e7ef] px-4 pt-4 pb-5 flex flex-col gap-4 shadow-[0_1px_3px_rgba(26,29,46,0.06)]">

      {/* Fingers + Grip + Edge */}
      <div className="flex gap-3">
        <div className="flex-1 min-w-0">
          <p className={labelCls} style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>Fingers</p>
          <select
            value={fingers}
            onChange={function (e) { setFingers(e.target.value) }}
            className={selectCls}
          >
            {FINGERS_OPTS.map(function (f) {
              return <option key={f} value={f}>{f}</option>
            })}
          </select>
        </div>
        <div className="flex-1 min-w-0">
          <p className={labelCls} style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>Grip</p>
          <select
            value={gripType}
            onChange={function (e) { setGripType(e.target.value) }}
            className={selectCls}
          >
            {GRIP_TYPE_OPTS.map(function (g) {
              return <option key={g.value} value={g.value}>{g.label}</option>
            })}
          </select>
        </div>
        <div className="flex-1 min-w-0">
          <p className={labelCls} style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>Edge</p>
          <select
            value={edgeSize}
            onChange={function (e) { setEdgeSize(e.target.value) }}
            className={selectCls}
          >
            {EDGE_OPTS.map(function (o) {
              return <option key={o.value} value={o.value}>{o.label}</option>
            })}
          </select>
        </div>
      </div>

      {/* Hang / Rest */}
      <div className="flex gap-3">
        <div className="flex-1 min-w-0">
          <p className={labelCls} style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>Hang (s)</p>
          <NumericStepper value={activeSecs} min={1} max={60}  step={1} onChange={setActiveSecs} />
        </div>
        <div className="flex-1 min-w-0">
          <p className={labelCls} style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>Rest (s)</p>
          <NumericStepper value={restSecs}   min={1} max={120} step={1} onChange={setRestSecs} />
        </div>
      </div>

      {/* Sets / Reps */}
      <div className="flex gap-3">
        <div className="flex-1 min-w-0">
          <p className={labelCls} style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>Sets</p>
          <NumericStepper value={sets} min={1} max={20} step={1} onChange={setSets} />
        </div>
        <div className="flex-1 min-w-0">
          <p className={labelCls} style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>Reps</p>
          <NumericStepper value={reps} min={1} max={20} step={1} onChange={setReps} />
        </div>
      </div>

      {/* Weight */}
      <div>
        <p className={labelCls} style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>Weight</p>
        <select
          value={weight}
          onChange={function (e) { setWeight(Number(e.target.value)) }}
          className={selectCls + ' text-center'}
        >
          <optgroup label="Assisted (pulley)">
            {HANG_WEIGHT.assisted.map(function (v) {
              return <option key={v} value={v}>{v} kg</option>
            })}
          </optgroup>
          <optgroup label="Bodyweight">
            <option value={0}>BW</option>
          </optgroup>
          <optgroup label="Added weight">
            {HANG_WEIGHT.added.map(function (v) {
              return <option key={v} value={v}>+{v} kg</option>
            })}
          </optgroup>
        </select>
      </div>

      <button
        onClick={handleGo}
        className="w-full py-3.5 rounded-xl text-white font-black text-lg shadow-sm transition-transform active:scale-95"
        style={{ background: '#8b5cf6', fontFamily: "'Barlow Condensed', sans-serif" }}
      >
        Go
      </button>
    </div>
  )
}

function HangMode({ hangRoutines, hangTimer, setHangTimer, onSaved }) {
  const [hangTab, setHangTab] = useState('free-hang')

  return (
    <div className="flex flex-col gap-0">
      {/* Sub-tabs */}
      <div className="flex gap-1 px-4 pb-0 border-b border-[#e5e7ef]">
        {HANG_TABS.map(function (t) {
          var active = hangTab === t.key
          return (
            <button
              key={t.key}
              onClick={function () { setHangTab(t.key) }}
              className={'px-4 py-2 text-sm font-semibold border-b-2 transition-colors -mb-px ' + (
                active
                  ? 'border-[#8b5cf6] text-[#8b5cf6]'
                  : 'border-transparent text-[#6b7189] hover:text-[#1a1d2e]'
              )}
              style={{ fontFamily: "'Barlow Condensed', sans-serif", letterSpacing: '0.3px' }}
            >
              {t.label}
            </button>
          )
        })}
      </div>

      <div className="pt-4">
        {/* Routines sub-tab */}
        {hangTab === 'routines' && (
          <>
            {hangRoutines.length === 0 ? (
              <div className="px-4 pt-2 text-center">
                <p className="text-sm text-[#6b7189]">No hang routines yet.</p>
                <p className="text-xs text-[#7a8299] mt-1">Build one in Plan → Routines.</p>
              </div>
            ) : (
              <div className="bg-white rounded-2xl mx-4 overflow-hidden border border-[#e5e7ef] shadow-[0_1px_3px_rgba(26,29,46,0.06)]">
                {hangRoutines.map(function (r) {
                  var grips     = r.grips || []
                  var totalMins = Math.round(routineSeconds(grips) / 60)
                  return (
                    <button
                      key={r.id}
                      onClick={function () { setHangTimer({ open: true, routine: r }) }}
                      className="w-full flex items-center gap-3 px-4 py-3.5 border-b border-[#f0f1f5] last:border-0 hover:bg-[#f8f9fc] active:bg-[#f5eeff] transition-colors text-left"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-[#1a1d2e] truncate" style={{ fontFamily: "'Barlow Condensed', sans-serif", fontSize: '15px' }}>{r.name}</p>
                        <p className="text-xs text-[#6b7189] mt-0.5">
                          {grips.length} grip{grips.length !== 1 ? 's' : ''}
                          {totalMins > 0 && (' · ~' + totalMins + ' min')}
                        </p>
                        {r.description ? (
                          <p className="text-xs text-[#6b7189] mt-0.5 truncate">{r.description}</p>
                        ) : null}
                      </div>
                      <span
                        className="shrink-0 px-2.5 py-1 rounded-lg text-xs font-bold text-white"
                        style={{ background: '#8b5cf6', fontFamily: "'Barlow Condensed', sans-serif" }}
                      >
                        Start
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </>
        )}

        {/* Free Hang sub-tab */}
        {hangTab === 'free-hang' && (
          <FreeHangSetup
            onStart={function (routine) { setHangTimer({ open: true, routine: routine }) }}
          />
        )}
      </div>

      <HangboardTimer
        routine={hangTimer.routine}
        open={hangTimer.open}
        onClose={function () { setHangTimer({ open: false, routine: null }) }}
        onSaved={onSaved}
      />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Health mode — mood, weight, alcohol, off periods
// ---------------------------------------------------------------------------

function HealthMode({ onDrinkSheetOpen, toWeight }) {
  var { profile, saveProfile } = useProfile()
  var { entries, addEntry, updateEntry } = useWeightLog()
  var { entries: drinkEntries, deleteEntry: deleteDrink } = useDrinkLog()

  var barlow      = { fontFamily: "'Barlow Condensed', sans-serif" }
  var labelCls    = 'text-[12px] font-bold text-[#6b7189] uppercase tracking-widest mb-2'
  var inputCls    = 'px-2.5 py-1.5 rounded-lg border border-[#e5e7ef] text-sm text-[#1a1d2e] bg-white focus:outline-none focus:border-[' + HEALTH_ACCENT + '] transition-colors'

  // Arriving from the Weight widget's +: bring the card into view. The browser's
  // own scroll, because the page scrolls inside the app's shell.
  var weightRef = useRef(null)
  useEffect(function () {
    if (toWeight && weightRef.current) weightRef.current.scrollIntoView({ block: 'center' })
  }, [toWeight])

  var today      = localToday()
  var lastEntry  = entries.length > 0 ? entries[0] : null
  var todayEntry = lastEntry && lastEntry.date === today ? lastEntry : null

  var [weightKg,   setWeightKg]   = useState(lastEntry ? String(lastEntry.weight) : (profile && profile.weightKg ? String(profile.weightKg) : ''))
  var [logged,     setLogged]     = useState(false)
  var [confirmDel, setConfirmDel] = useState(null)

  // Weighing the same as yesterday is still today's weigh-in. The button used
  // to refuse any value equal to the last entry, so 72.0 after 72.0 could not
  // be logged without typing 72.1 first (2026-10-11). It only refuses what
  // today already holds.
  var weightValid = weightKg !== '' && Number(weightKg) > 0
  var sameAsToday = !!todayEntry && String(todayEntry.weight) === weightKg
  var canLog      = weightValid && !sameAsToday

  function handleLogWeight() {
    if (!canLog) return
    var w = Number(weightKg)
    if (todayEntry) { updateEntry(todayEntry.id, { weight: w }) }
    else { addEntry(today, w, null) }
    saveProfile({ weightKg: w })
    setLogged(true)
    setTimeout(function () { setLogged(false) }, 2000)
  }

  // Today's drinks
  var todayDrinks = drinkEntries.filter(function (e) { return e.date === today })
  var todayUnits  = todayDrinks.reduce(function (sum, e) { return sum + e.units }, 0)

  // Weight hint
  var weightHint = ''
  if (lastEntry && lastEntry.date !== today) {
    var then = new Date(lastEntry.date + 'T12:00:00')
    var nowD = new Date(today + 'T12:00:00')
    var days = Math.round((nowD - then) / 86400000)
    if (days === 1)      weightHint = 'logged yesterday'
    else if (days <= 7)  weightHint = 'logged ' + days + 'd ago'
  } else if (lastEntry && lastEntry.date === today) {
    weightHint = 'logged today'
  }

  return (
    <div className="flex flex-col gap-4 px-4 pt-4">

      <MoodCard accent={HEALTH_ACCENT} />

      {/* Weight section */}
      <div ref={weightRef} className="bg-white rounded-2xl border border-[#e5e7ef] px-4 pt-3 pb-4 shadow-[0_1px_3px_rgba(26,29,46,0.06)]">
        <p className={labelCls} style={barlow}>Weight</p>
        <div className="flex items-center gap-2">
          <input
            className={inputCls + ' w-20 text-center'}
            type="number"
            inputMode="decimal"
            value={weightKg}
            onChange={function (e) { setWeightKg(e.target.value) }}
            placeholder="70"
          />
          <span className="text-sm text-[#7a8299]" style={barlow}>kg</span>
          {weightHint && (
            <span className="text-[12px] text-[#7a8299]" style={barlow}>{weightHint}</span>
          )}
          <button
            onClick={handleLogWeight}
            disabled={!canLog && !logged}
            className="ml-auto px-3 py-1.5 rounded-lg text-xs font-bold text-white transition-colors disabled:bg-[#f1f2f6]! disabled:text-[#9aa0b4]!"
            style={{
              background: logged ? '#2a9d5c' : canLog ? HEALTH_ACCENT : '#d4d6e0',
              fontFamily: "'Barlow Condensed', sans-serif",
              cursor: canLog || logged ? 'pointer' : 'default',
            }}
          >
            {logged ? 'Saved ✓' : 'Save'}
          </button>
        </div>
      </div>

      {/* Alcohol section */}
      <div className="bg-white rounded-2xl border border-[#e5e7ef] px-4 pt-3 pb-4 shadow-[0_1px_3px_rgba(26,29,46,0.06)]">
        <div className="flex items-center justify-between mb-3">
          <p className={labelCls} style={barlow}>Alcohol</p>
          {todayDrinks.length > 0 && (
            <span className="text-[12px] font-bold" style={{ color: todayUnits > 6 ? '#ef4444' : todayUnits > 2 ? '#d97706' : HEALTH_ACCENT, ...barlow }}>
              {Math.round(todayUnits * 10) / 10} units today
            </span>
          )}
        </div>

        {/* Today's drink entries */}
        {todayDrinks.length > 0 && (
          <div className="mb-3 flex flex-col gap-1">
            {todayDrinks.map(function (e) {
              return (
                <div key={e.id} className="flex items-center gap-2 py-1">
                  <span className="text-xs font-semibold text-[#1a1d2e] flex-1" style={barlow}>
                    {e.quantity !== 1 ? e.quantity + '× ' : ''}{DRINK_TYPE_LABELS[e.type] || e.type}
                    {e.label ? ' · ' + e.label : ''}
                  </span>
                  <span className="text-xs text-[#6b7189]" style={barlow}>{e.units} units</span>
                  <button
                    onClick={function () {
                      if (confirmDel === e.id) { deleteDrink(e.id); setConfirmDel(null) }
                      else { setConfirmDel(e.id) }
                    }}
                    className="p-1 rounded-lg transition-colors shrink-0"
                    style={confirmDel === e.id ? { color: '#fff', background: '#e11d48' } : { color: '#7a8299' }}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              )
            })}
          </div>
        )}

        {todayDrinks.length === 0 && (
          <p className="text-xs text-[#7a8299] mb-3">None logged today</p>
        )}

        <button
          type="button"
          onClick={onDrinkSheetOpen}
          className="w-full py-2 rounded-xl text-white text-sm font-bold transition-colors"
          style={{ background: HEALTH_ACCENT, fontFamily: "'Barlow Condensed', sans-serif" }}
        >
          + Add drink
        </button>
      </div>

      <OffPeriodsCard accent={HEALTH_ACCENT} />

    </div>
  )
}

// ---------------------------------------------------------------------------
// Log page
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Mode constants
// ---------------------------------------------------------------------------

var HEALTH_ACCENT = '#2a9d5c'

var DRINK_TYPE_LABELS = { beer_cider: 'Beer/Cider', wine: 'Wine', spirit: 'Spirit', other: 'Other' }

const MODES = [
  { key: 'climb',  label: 'Climb',  accent: '#c0622a' },
  { key: 'hang',   label: 'Hang',   accent: '#8b5cf6' },
  { key: 'train',  label: 'Train',  accent: '#4f7ef8' },
  { key: 'cardio', label: 'Cardio', accent: '#0d9488' },
  { key: 'health', label: 'Health', accent: HEALTH_ACCENT },
]

// Where a Dashboard widget's + lands (`logTo`, WidgetShell).
const LOG_TO_MODE = { boulder: 'climb', rope: 'climb', cardio: 'cardio', alcohol: 'health', weight: 'health', mood: 'health' }

const TRAIN_TABS = [
  { key: 'exercises', label: 'Exercises' },
  { key: 'routines',  label: 'Routines' },
]

// ---------------------------------------------------------------------------
// Log page
// ---------------------------------------------------------------------------

export default function Log() {
  const { routines: hangRoutines } = useHangRoutines()
  const { routines: gymRoutines } = useRoutines()
  const location = useLocation()
  const navigate = useNavigate()
  const handledRef = useRef(null)
  const { sessions, updateSession } = useSessions()

  // Arriving to continue an open session (the Dashboard row, History's
  // *Continue logging*): a climb session continues in the Climb form, a gym
  // session reopens its sheet on Train (BTL-B154). The effect below clears the
  // history state so a reload does not.
  var arriving = (location.state && location.state.continueSession) || null
  var arrivingSession = arriving ? sessions.filter(function (s) { return s.id === arriving })[0] || null : null
  var arrivingGym = !!(arrivingSession && arrivingSession.type === 'gym')

  // Arriving from a Dashboard widget's +. Read once; the effect below clears it.
  const [logTo] = useState((location.state && location.state.logTo) || null)

  const [mode, setMode]               = useState(arrivingGym ? 'train' : LOG_TO_MODE[logTo] || 'climb')
  const [tab, setTab]                 = useState(arrivingGym && arrivingSession.routineId ? 'routines' : 'exercises')
  // `session` is a snapshot of the open gym session being continued (the
  // sheet re-seeds when it changes, so never the live copy); `askFeel` opens
  // it asking for a feel, as *Finish* does without one.
  const [gymLogSheet,    setGymLogSheet]    = useState(function () {
    return arrivingGym
      ? { open: true, source: null, session: arrivingSession, askFeel: !!location.state.askFeel }
      : { open: false, source: null, session: null, askFeel: false }
  })
  const [hangTimer,      setHangTimer]      = useState({ open: false, routine: null })
  const [cardioSheetActivity, setCardioSheetActivity] = useState(null)
  const [drinkSheetOpen,  setDrinkSheetOpen]  = useState(logTo === 'alcohol')
  const [toast, setToast]                   = useState(null)

  // The open climb session, continued in the logging form (BTL-B75). Arriving
  // from the Dashboard's Continue row starts here already continuing.
  // `askFeel`: opened by *Finish* on a session with no feel yet — the form
  // opens asking for one, since a session cannot close without it (BTL-B109).
  const [continuing, setContinuing] = useState(function () {
    return arrivingGym ? null : arriving
  })
  const [askFeel, setAskFeel] = useState(function () {
    return !arrivingGym && !!(location.state && location.state.askFeel)
  })
  const [newClimbCount, setNewClimbCount]         = useState(0)
  const [recapId, setRecapId]                     = useState(null)

  function openLogSheet(source) {
    setGymLogSheet({ open: true, source: source, session: null, askFeel: false })
  }

  function continueGym(session, ask) {
    setGymLogSheet({ open: true, source: null, session: session, askFeel: !!ask })
  }

  // Deep-link from a push reminder: /log?routine=<id> (BTL-B64). Turned into
  // the same request the Dashboard chip makes, replacing the URL so a reload
  // does not open the routine again. A routine that is neither gym nor hang,
  // or no longer exists, just lands on Log.
  var routineParam = new URLSearchParams(location.search).get('routine')
  useEffect(function () {
    if (!routineParam) return
    var kind = routineParam === CLIMB_ENTRY_ID ? 'climb'
      : routineParam === MOOD_ENTRY_ID ? 'mood'
      : hangRoutines.some(function (r) { return r.id === routineParam }) ? 'hang'
      : gymRoutines.some(function (r) { return r.id === routineParam }) ? 'gym'
      : null
    handledRef.current = null // a second tap on the same reminder opens it again
    navigate('/log', { replace: true, state: kind ? { openRoutine: { id: routineParam, kind: kind } } : null })
  }, [routineParam, hangRoutines, gymRoutines, navigate])

  // Deep-link from Dashboard "Due today" chip: auto-open the right sheet.
  // Ref-based one-shot so we don't loop or re-trigger on tab/mode changes.
  useEffect(function () {
    var req = location.state && location.state.openRoutine
    if (!req) return
    var reqKey = req.kind + ':' + req.id
    if (handledRef.current === reqKey) return

    if (req.kind === 'hang') {
      var hr = hangRoutines.find(function (r) { return r.id === req.id })
      if (!hr) return  // hang routines may load async — wait
      handledRef.current = reqKey
      setMode('hang')
      setHangTimer({ open: true, routine: hr })
    } else if (req.kind === 'gym') {
      handledRef.current = reqKey
      setMode('train')
      setTab('routines')
      setGymLogSheet({ open: true, source: { type: 'routine', id: req.id }, session: null, askFeel: false })
    } else if (req.kind === 'climb') {
      // A scheduled climbing session: Log on Climb, grades ready (2026-10-11).
      handledRef.current = reqKey
      setMode('climb')
    } else if (req.kind === 'mood') {
      // The daily mood reminder: Health, where the mood card is first.
      handledRef.current = reqKey
      setMode('health')
    }
  }, [location.state, hangRoutines])

  useEffect(function () {
    if (location.state && (location.state.continueSession || location.state.logTo)) navigate('/log', { replace: true, state: null })
  }, [location.state, navigate])

  var defaultDiscipline = logTo === 'boulder' ? 'boulder'
    : logTo === 'rope' ? lastClimbDiscipline(sessions, ['toprope', 'lead']) || 'toprope'
    : lastClimbDiscipline(sessions)
  var today = localToday()
  var continuingSession = continuing
    ? sessions.filter(function (s) { return s.id === continuing })[0] || null
    : null
  var continueCard = !continuingSession && newClimbCount === 0
    ? openClimbSession(sessions)
    : null
  var openGym = openGymSession(sessions)

  function handleClose() {
    setGymLogSheet({ open: false, source: null, session: null, askFeel: false })
  }

  function showToast(text) {
    setToast(text)
    setTimeout(function () { setToast(null) }, 2500)
  }

  function handleSaved() {
    showToast('Session saved')
  }

  // Done on the climb logger: the session is finished (`endedAt`), and the
  // recap says so, with what it changed (BTL-B182).
  function handleClimbDone(id) {
    setContinuing(null)
    setAskFeel(false)
    setRecapId(id)
  }

  function continueSession(id) {
    setAskFeel(false)
    setContinuing(id)
  }

  // Finish closes a session that has a feel; one without opens it asking for
  // the feel, and its Done closes it (BTL-B109).
  function finishSession(session) {
    if (!session.difficulty) {
      if (session.type === 'gym') { continueGym(session, true); return }
      setAskFeel(true)
      setContinuing(session.id)
      return
    }
    updateSession(session.id, finishPatch(session, new Date().toISOString()))
    if (session.type === 'climb') setRecapId(session.id)
    else showToast('Session finished')
  }

  return (
    <div className="flex flex-col min-h-full pb-8">

      {/* Mode switcher */}
      <div className="px-4 pt-4 pb-4">
        <div className="flex gap-2 p-1 bg-white border border-[#e5e7ef] rounded-xl">
          {MODES.map(function (m) {
            var active = mode === m.key
            return (
              <button
                key={m.key}
                onClick={function () { setMode(m.key) }}
                className="flex-1 py-2 rounded-lg text-sm font-bold transition-all"
                style={
                  active
                    ? { background: m.accent, color: '#fff',    fontFamily: "'Barlow Condensed', sans-serif", boxShadow: '0 1px 4px rgba(0,0,0,0.12)' }
                    : { background: 'transparent', color: '#6b7189', fontFamily: "'Barlow Condensed', sans-serif" }
                }
              >
                {m.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* ── TRAIN mode ── */}
      {mode === 'train' && (
        <>
          {/* Sub-tabs */}
          <div className="flex gap-1 px-4 pb-0 border-b border-[#e5e7ef]">
            {TRAIN_TABS.map(function (t) {
              var active = tab === t.key
              return (
                <button
                  key={t.key}
                  onClick={function () { setTab(t.key) }}
                  className={`px-4 py-2 text-sm font-semibold border-b-2 transition-colors -mb-px ${
                    active
                      ? 'border-[#4f7ef8] text-[#4f7ef8]'
                      : 'border-transparent text-[#6b7189] hover:text-[#1a1d2e]'
                  }`}
                  style={{ fontFamily: "'Barlow Condensed', sans-serif", letterSpacing: '0.3px' }}
                >
                  {t.label}
                </button>
              )
            })}
          </div>

          <div className="pt-4">
            {openGym && !gymLogSheet.open && (
              <ContinueSessionCard
                session={openGym}
                today={today}
                onContinue={function () { continueGym(openGym, false) }}
                onFinish={function () { finishSession(openGym) }}
              />
            )}
            {tab === 'routines'  && <RoutinesTab  onLog={openLogSheet} />}
            {tab === 'exercises' && <ExercisesTab onLog={openLogSheet} />}
          </div>

          <GymLogSheet
            live
            source={gymLogSheet.source}
            initialSession={gymLogSheet.session}
            askFeel={gymLogSheet.askFeel}
            open={gymLogSheet.open}
            onClose={handleClose}
            onSaved={handleSaved}
          />
        </>
      )}

      {/* ── CLIMB mode ── */}
      {mode === 'climb' && continuingSession && (
        <>
          <div className="mx-4 mb-3 flex items-center justify-between gap-3">
            <p className="text-[12px] font-bold text-[#6b7189] uppercase tracking-widest truncate" style={{ fontFamily: "'Barlow Condensed', sans-serif" }}>
              Continuing · {sessionDayLabel(continuingSession.date, today)}{sessionVenue(continuingSession) ? ' · ' + sessionVenue(continuingSession) : ''}
            </p>
            <button
              onClick={function () { setContinuing(null); setAskFeel(false) }}
              className="text-xs font-bold text-[#6b7189] hover:text-[#1a1d2e] shrink-0"
              style={{ fontFamily: "'Barlow Condensed', sans-serif" }}
            >
              Back
            </button>
          </div>
          <ClimbLogger key={continuingSession.id + (askFeel ? ':ask' : '')} live askFeel={askFeel} initialSession={continuingSession} onSaved={handleClimbDone} />
        </>
      )}
      {mode === 'climb' && !continuingSession && (
        <>
          {continueCard && (
            <ContinueSessionCard
              session={continueCard}
              today={today}
              onContinue={function () { continueSession(continueCard.id) }}
              onFinish={function () { finishSession(continueCard) }}
            />
          )}
          <ClimbLogger key="new" live onSaved={handleClimbDone} onClimbCount={setNewClimbCount} defaultDiscipline={defaultDiscipline} />
        </>
      )}

      {/* ── HANG mode ── */}
      {mode === 'hang' && (
        <HangMode
          hangRoutines={hangRoutines}
          hangTimer={hangTimer}
          setHangTimer={setHangTimer}
          onSaved={handleSaved}
        />
      )}

      {/* ── CARDIO mode ── */}
      {mode === 'cardio' && (
        <div className="px-4 pt-4">
          <div className="grid grid-cols-3 gap-2">
            {[
              { key: 'swim',  label: 'Swim'  },
              { key: 'walk',  label: 'Walk'  },
              { key: 'run',   label: 'Run'   },
              { key: 'cycle', label: 'Cycle' },
              { key: 'sport', label: 'Sport' },
              { key: 'other', label: 'Other' },
            ].map(function (a) {
              return (
                <button
                  key={a.key}
                  type="button"
                  onClick={function () { setCardioSheetActivity(a.key) }}
                  className="py-3 rounded-xl font-bold transition-colors"
                  style={{
                    background: '#ecfdf5',
                    color: '#0d9488',
                    fontFamily: "'Barlow Condensed', sans-serif",
                    fontSize: '15px',
                  }}
                >
                  {a.label}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* ── HEALTH mode ── */}
      {mode === 'health' && (
        <HealthMode onDrinkSheetOpen={function () { setDrinkSheetOpen(true) }} toWeight={logTo === 'weight'} />
      )}

      <CardioLogSheet
        open={cardioSheetActivity !== null}
        initialActivity={cardioSheetActivity}
        onClose={function () { setCardioSheetActivity(null) }}
        onSaved={handleSaved}
      />

      <DrinkLogSheet
        open={drinkSheetOpen}
        onClose={function () { setDrinkSheetOpen(false) }}
        onSaved={handleSaved}
      />

      <RecapSheet
        session={sessions.filter(function (s) { return s.id === recapId })[0] || null}
        onClose={function () { setRecapId(null) }}
      />

      {/* Toast */}
      {toast && (
        <div
          className="fixed bottom-24 left-1/2 -translate-x-1/2 md:bottom-10 z-50 px-4 py-2 rounded-full text-white text-sm font-semibold shadow-lg pointer-events-none"
          style={{ background: '#1a1d2e', fontFamily: "'Barlow Condensed', sans-serif" }}
        >
          {toast}
        </div>
      )}
    </div>
  )
}
