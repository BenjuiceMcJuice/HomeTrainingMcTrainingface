import { useState, useMemo } from 'react'
import WidgetShell from './WidgetShell'
import WidgetMark from './WidgetMark'
import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react'
import { todayStr, describeDay } from '../../lib/stats'
import { periodsOn, periodTitle } from '../../lib/offPeriods'
import { barlow, jsToScheduleDay } from '../../lib/utils'

/**
 * Every session type gets a colour. Cardio was missing until widget phase E —
 * a swim or a run left the day blank, and the legend said nothing about it.
 * A type absent from here falls back to the neutral pair below rather than
 * rendering as nothing at all.
 */
const TYPE_COLOR = {
  gym:       { bg: '#d5e4d8', text: '#2a6e3f' },
  climb:     { bg: '#f0d9c8', text: '#b05a1a' },
  hangboard: { bg: '#e4d8f0', text: '#6b3fa0' },
  cardio:    { bg: '#cfeae4', text: '#0d7a6e' },
}

const UNKNOWN_TYPE = { bg: '#e8eaf0', text: '#5a6070' }

const DOT_COLOR = {
  gym:       '#2a6e3f',
  climb:     '#b05a1a',
  hangboard: '#6b3fa0',
  cardio:    '#0d9488',
}

const UNKNOWN_DOT = '#6b7189'

// Off periods run as one line under the days they cover, whatever was logged on
// them, in a colour no session type uses (BTL-B198).
const OFF_COLOR = '#4f7ef8'

const DAY_LABELS  = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

const buildMonthGrid = (year, month) => {
  const first   = new Date(year, month, 1)
  let firstDow  = first.getDay()
  firstDow = firstDow === 0 ? 6 : firstDow - 1
  const daysInMonth = new Date(year, month + 1, 0).getDate()

  const rows = []
  let row = []
  for (let b = 0; b < firstDow; b++) row.push(null)
  for (let d = 1; d <= daysInMonth; d++) {
    const ds = year + '-' + String(month + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0')
    row.push(ds)
    if (row.length === 7) { rows.push(row); row = [] }
  }
  if (row.length > 0) {
    while (row.length < 7) row.push(null)
    rows.push(row)
  }
  return rows
}

export default function ActivityCalendar({ sessions, scheduleEntries, drinkLog, offPeriods, offDetails, editMode }) {
  const now = new Date()
  const [viewYear,  setViewYear]  = useState(now.getFullYear())
  const [viewMonth, setViewMonth] = useState(now.getMonth())
  const [selected,  setSelected]  = useState(null)

  const dateTypes = useMemo(() => {
    const map = {}
    sessions.forEach(s => {
      if (!map[s.date]) map[s.date] = {}
      map[s.date][s.type] = true
    })
    return map
  }, [sessions])

  const scheduledDays = useMemo(() => {
    const set = {}
    ;(scheduleEntries || []).forEach(e => e.days.forEach(d => { set[d] = true }))
    return set
  }, [scheduleEntries])

  const drinkDays = useMemo(() => {
    var set = new Set()
    ;(drinkLog || []).forEach(function(e) { if (e.date) set.add(e.date) })
    return set
  }, [drinkLog])

  const grid  = useMemo(() => buildMonthGrid(viewYear, viewMonth), [viewYear, viewMonth])
  const today = todayStr()

  // The collapsed card has to say something (declutter contract 1) — it used to
  // fold down to the bare words "Activity calendar".
  const monthPrefix = viewYear + '-' + String(viewMonth + 1).padStart(2, '0')
  const monthStats  = useMemo(() => {
    const inMonth = sessions.filter(s => s.date && s.date.slice(0, 7) === monthPrefix)
    const byType  = {}
    inMonth.forEach(s => { byType[s.type] = (byType[s.type] || 0) + 1 })
    const breakdown = Object.keys(byType)
      .sort((a, b) => byType[b] - byType[a])
      .map(t => byType[t] + ' ' + t)
      .join('  ·  ')
    return { count: inMonth.length, breakdown }
  }, [sessions, monthPrefix])

  const day = selected ? describeDay(selected, sessions, drinkLog) : null

  const isOff = (dateStr) => !!dateStr && periodsOn(offPeriods, dateStr, today).length > 0
  // Room between the weeks, so the line reads as under one and not over the next.
  const anyOff = grid.some(row => row.some(isOff))
  const offText = selected
    ? periodsOn(offPeriods, selected, today).map(p => periodTitle(p, (offDetails || {})[p.id])).join('  ·  ')
    : ''

  const isScheduled = (dateStr) => {
    if (!dateStr) return false
    const d = new Date(dateStr + 'T12:00:00')
    return !!scheduledDays[jsToScheduleDay(d.getDay())]
  }

  const prevMonth = () => {
    setSelected(null)
    if (viewMonth === 0) { setViewYear(viewYear - 1); setViewMonth(11) }
    else setViewMonth(viewMonth - 1)
  }

  const nextMonth = () => {
    setSelected(null)
    if (viewMonth === 11) { setViewYear(viewYear + 1); setViewMonth(0) }
    else setViewMonth(viewMonth + 1)
  }

  const cellStyle = (dateStr) => {
    if (!dateStr) return {}
    const types = dateTypes[dateStr]
    if (!types) return {}
    const keys = Object.keys(types)
    if (keys.length === 1) {
      const tc = TYPE_COLOR[keys[0]] || UNKNOWN_TYPE
      return { background: tc.bg, color: tc.text }
    }
    return { background: '#e8ddd4', color: '#5a4a3a' }
  }

  const typeDots = (dateStr) => {
    if (!dateStr) return null
    const types = dateTypes[dateStr]
    if (!types) return null
    return Object.keys(types).map(k => DOT_COLOR[k] || UNKNOWN_DOT)
  }

  return (
    <div className="px-4">
      <div className="bg-white rounded-2xl border border-[#e5e7ef] shadow-[0_1px_3px_rgba(26,29,46,0.06)] overflow-hidden relative">

        <WidgetShell
          widgetKey="activityCalendar"
          editMode={editMode}
          headerClassName="px-4 py-3"
          header={
            <>
              <div className="flex items-baseline gap-1.5">
                <WidgetMark icon={CalendarDays} accent="#6b7189" />
                <span className="text-[13px] font-bold text-[#3d4258] uppercase tracking-wide" style={barlow}>
                  Activity
                </span>
                <span className="font-black text-[#1a1d2e] text-lg leading-none" style={barlow}>{monthStats.count}</span>
                <span className="text-[12px] font-bold text-[#6b7189]" style={barlow}>
                  {monthStats.count === 1 ? 'session' : 'sessions'}
                </span>
                <span className="text-[12px] text-[#7a8299]" style={barlow}>{MONTH_NAMES[viewMonth]}</span>
              </div>
              <p className="text-[13px] text-[#6b7189] mt-0.5 truncate" style={barlow}>
                {monthStats.breakdown || 'Nothing logged this month'}
              </p>
            </>
          }
        >
          <div className="px-4 pb-4">
            <div className="flex items-center justify-between mb-4">
              <button onClick={prevMonth} className="w-9 h-9 rounded-xl border border-[#e5e7ef] flex items-center justify-center text-[#6b7189] hover:bg-[#f4f5f9] transition-colors">
                <ChevronLeft size={18} />
              </button>
              <p className="font-black text-[#1a1d2e]" style={{ ...barlow, fontSize: '20px' }}>
                {MONTH_NAMES[viewMonth]} {viewYear}
              </p>
              <button onClick={nextMonth} className="w-9 h-9 rounded-xl border border-[#e5e7ef] flex items-center justify-center text-[#6b7189] hover:bg-[#f4f5f9] transition-colors">
                <ChevronRight size={18} />
              </button>
            </div>

            <div className="grid grid-cols-7 mb-1">
              {DAY_LABELS.map((label, i) => (
                <div key={i} className="flex items-center justify-center py-1">
                  <span className="text-xs font-bold text-[#6b7189]" style={barlow}>{label}</span>
                </div>
              ))}
            </div>

            {grid.map((row, ri) => (
              <div key={ri} className={'grid grid-cols-7 gap-1 ' + (anyOff ? 'mb-2.5' : 'mb-1')}>
                {row.map((ds, ci) => {
                  if (!ds) return <div key={ci} />
                  const dayNum    = parseInt(ds.slice(8), 10)
                  const isToday   = ds === today
                  const style     = cellStyle(ds)
                  const hasData   = !!dateTypes[ds]
                  const scheduled = !hasData && isScheduled(ds)
                  const dots      = typeDots(ds)

                  const off = isOff(ds)
                  // Joined to its neighbour across the gap, so a week off is one line.
                  const offLeft  = off && ci > 0 && isOff(row[ci - 1])
                  const offRight = off && ci < 6 && isOff(row[ci + 1])

                  const isPicked = selected === ds

                  return (
                    <button
                      key={ci}
                      type="button"
                      onClick={() => setSelected(prev => prev === ds ? null : ds)}
                      aria-label={ds}
                      aria-pressed={isPicked}
                      className="flex flex-col items-center justify-center rounded-xl aspect-square w-full"
                      style={{
                        position: 'relative',
                        border: 0, padding: 0, cursor: 'pointer',
                        background: 'transparent',
                        ...(hasData ? style : scheduled ? { background: '#f0f1f5' } : {}),
                        ...(isToday ? { border: '2px dashed #6b7189' } : {}),
                        ...(isPicked ? { boxShadow: '0 0 0 2px rgba(26,29,46,0.45)' } : {}),
                      }}
                    >
                      {drinkDays.has(ds) && (
                        <div style={{ position: 'absolute', top: '4px', right: '4px', width: '5px', height: '5px', borderRadius: '50%', background: '#b05080' }} />
                      )}
                      {off && (
                        <div style={{
                          position: 'absolute', bottom: '-4px', height: '3px', background: OFF_COLOR,
                          left: offLeft ? '-2px' : '3px', right: offRight ? '-2px' : '3px',
                          borderRadius: (offLeft ? '0' : '2px') + ' ' + (offRight ? '0' : '2px') + ' ' + (offRight ? '0' : '2px') + ' ' + (offLeft ? '0' : '2px'),
                        }} />
                      )}
                      <span
                        className="font-bold leading-none"
                        style={{ ...barlow, fontSize: '15px', color: hasData ? (style.color || '#1a1d2e') : scheduled ? '#6b7189' : '#1a1d2e' }}
                      >
                        {dayNum}
                      </span>
                      {dots && (
                        <div className="flex items-center gap-0.5 mt-0.5">
                          {dots.map((c, di) => (
                            <div key={di} className="rounded-full" style={{ width: '4px', height: '4px', background: c }} />
                          ))}
                        </div>
                      )}
                    </button>
                  )
                })}
              </div>
            ))}

            {/* Tap a day → what happened on it. The dots say that something did;
                this says what, from data History already renders. */}
            <div className="mt-2 pt-2.5 border-t border-[#f0f1f5]">
              {day ? (
                <p className="text-[13px] text-[#1a1d2e]" style={barlow}>
                  <span className="font-bold">{day.label}</span>
                  {offText && <span className="text-[#6b7189]"> · {offText}</span>}
                  {day.isEmpty
                    ? !offText && <span className="text-[#7a8299]"> · nothing logged</span>
                    : <span className="text-[#6b7189]"> · {day.parts.join('  ·  ')}</span>}
                </p>
              ) : (
                <p className="text-[13px] text-[#7a8299]" style={barlow}>Tap a day to see what you did</p>
              )}
            </div>

            <div className="flex items-center gap-3 mt-2 pt-2.5 border-t border-[#f0f1f5] flex-wrap">
              {[
                { label: 'Gym',       bg: TYPE_COLOR.gym.bg },
                { label: 'Climb',     bg: TYPE_COLOR.climb.bg },
                { label: 'Hang',      bg: TYPE_COLOR.hangboard.bg },
                { label: 'Cardio',    bg: TYPE_COLOR.cardio.bg },
                { label: 'Scheduled', bg: '#f0f1f5' },
                { label: 'Alcohol',   bg: '#b05080', round: true },
                ...(offPeriods && offPeriods.length ? [{ label: 'Off', bg: OFF_COLOR, line: true }] : []),
              ].map(item => (
                <div key={item.label} className="flex items-center gap-1.5">
                  <div style={{ width: '10px', height: item.line ? '3px' : '10px', background: item.bg, borderRadius: item.round ? '50%' : '3px', flexShrink: 0 }} />
                  <span className="text-[12px] font-semibold text-[#6b7189]" style={barlow}>{item.label}</span>
                </div>
              ))}
            </div>
          </div>
        </WidgetShell>
      </div>
    </div>
  )
}
