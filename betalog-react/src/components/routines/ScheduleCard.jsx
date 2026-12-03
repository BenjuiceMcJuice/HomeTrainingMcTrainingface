import { useState } from 'react'
import { X, Plus, CalendarDays, Bell, BellOff } from 'lucide-react'
import useSchedule from '../../hooks/useSchedule'
import { entryTimes, CLIMB_ENTRY_ID, CLIMB_ENTRY_NAME, isClimbEntry } from '../../lib/reminders'
import useRoutines from '../../hooks/useRoutines'
import useHangRoutines from '../../hooks/useHangRoutines'

var barlow = { fontFamily: "'Barlow Condensed', sans-serif" }

var DAY_KEYS   = [1, 2, 3, 4, 5, 6, 7]
var DAY_LABELS = { 1: 'M', 2: 'T', 3: 'W', 4: 'T', 5: 'F', 6: 'S', 7: 'S' }

/**
 * A starting time for a newly added reminder row.
 *
 * Something has to be persisted the moment the row appears, because the card
 * saves on change and an empty time is indistinguishable from "no reminder".
 * Evening first: the common case is a morning routine gaining an evening repeat.
 * @param {string[]} taken
 * @returns {string}
 */
function nextDefaultTime(taken) {
  var candidates = ['18:00', '07:00', '12:00', '21:00', '09:00', '20:00']
  for (var i = 0; i < candidates.length; i++) {
    if (taken.indexOf(candidates[i]) < 0) return candidates[i]
  }
  return '18:00'
}

export default function ScheduleCard() {
  var { entries, canAdd, addEntry, updateEntry, setReminderTimes, addReminderTime, removeReminderTime, maxTimes, removeEntry } = useSchedule()
  var { routines: gymRoutines }  = useRoutines()
  var { routines: hangRoutines } = useHangRoutines()

  var allRoutines = gymRoutines.concat(hangRoutines)

  var [adding,      setAdding]      = useState(false)
  var [newRoutine,  setNewRoutine]  = useState('')
  var [newDays,     setNewDays]     = useState([])
  var [newRemindAt, setNewRemindAt] = useState('')

  function toggleNewDay(d) {
    setNewDays(function (prev) {
      return prev.indexOf(d) >= 0
        ? prev.filter(function (x) { return x !== d })
        : prev.concat([d])
    })
  }

  function handleAdd() {
    if (!newRoutine || !newDays.length) return
    // A climbing session is an entry with no routine behind it (lib/reminders.js).
    var r = newRoutine === CLIMB_ENTRY_ID
      ? { id: CLIMB_ENTRY_ID, name: CLIMB_ENTRY_NAME }
      : allRoutines.find(function (r) { return r.id === newRoutine })
    if (!r) return
    addEntry(r.id, r.name, newDays.slice().sort(), newRemindAt)
    setAdding(false)
    setNewRoutine('')
    setNewDays([])
    setNewRemindAt('')
  }

  function toggleDay(entryId, currentDays, d) {
    var next = currentDays.indexOf(d) >= 0
      ? currentDays.filter(function (x) { return x !== d })
      : currentDays.concat([d]).sort()
    updateEntry(entryId, { days: next })
  }

  var usedRoutineIds = {}
  entries.forEach(function (e) { usedRoutineIds[e.routineId] = true })
  var availableRoutines = allRoutines.filter(function (r) { return !usedRoutineIds[r.id] })
  var climbAvailable    = !usedRoutineIds[CLIMB_ENTRY_ID]
  var anythingToAdd     = availableRoutines.length > 0 || climbAvailable

  return (
    <div className="bg-white rounded-2xl mx-4 border border-[#e5e7ef] overflow-hidden shadow-[0_1px_3px_rgba(26,29,46,0.06)]">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#e5e7ef]">
        <div className="flex items-center gap-2">
          <CalendarDays size={14} className="text-[#6b7189]" />
          <p className="font-bold text-[#1a1d2e] text-xs" style={barlow}>Schedule</p>
          <span className="text-[12px] text-[#7a8299]" style={barlow}>{entries.length}/3</span>
        </div>
        {canAdd && !adding && anythingToAdd && (
          <button
            onClick={function () { setAdding(true) }}
            className="flex items-center gap-1 px-2 py-0.5 rounded-lg text-[12px] font-bold text-[#8b5cf6] hover:bg-[#f5eeff] transition-colors"
            style={barlow}
          >
            <Plus size={12} />
            Add
          </button>
        )}
      </div>

      {/* Existing entries */}
      {entries.map(function (entry) {
        var isHang = hangRoutines.some(function (r) { return r.id === entry.routineId })
        var accent = isClimbEntry(entry) ? '#c0622a' : isHang ? '#8b5cf6' : '#4f7ef8'
        return (
          <div key={entry.id} className="px-4 py-2 border-b border-[#f0f1f5] last:border-0">
            <div className="flex items-center justify-between mb-1">
              <p className="text-xs font-semibold text-[#1a1d2e] truncate" style={barlow}>
                {entry.routineName || 'Routine'}
              </p>
              <button
                onClick={function () { removeEntry(entry.id) }}
                className="p-0.5 rounded-lg text-[#7a8299] hover:text-[#e11d48] hover:bg-[#fff5f5] transition-colors shrink-0"
              >
                <X size={11} />
              </button>
            </div>
            <div className="flex gap-1">
              {DAY_KEYS.map(function (d) {
                var active = entry.days.indexOf(d) >= 0
                return (
                  <button
                    key={d}
                    onClick={function () { toggleDay(entry.id, entry.days, d) }}
                    className="flex-1 py-0.5 rounded text-[12px] font-bold transition-colors"
                    style={active
                      ? { background: accent, color: '#fff', ...barlow }
                      : { background: '#f4f5f9', color: '#7a8299', ...barlow }
                    }
                  >
                    {DAY_LABELS[d]}
                  </button>
                )
              })}
            </div>

            {/* Reminder times. A routine can nudge morning and evening without
                occupying two of the three schedule slots — the times live on the
                entry, and the 3-entry cap stays a cap on routines. */}
            <div className="mt-1.5 space-y-1">
              {(entryTimes(entry).length ? entryTimes(entry) : ['']).map(function (t, i) {
                var times = entryTimes(entry)
                return (
                  <div key={t || 'none'} className="flex items-center gap-1.5">
                    {t
                      ? <Bell size={11} style={{ color: accent }} className="shrink-0" />
                      : <BellOff size={11} className="text-[#7a8299] shrink-0" />
                    }
                    <input
                      type="time"
                      value={t}
                      onChange={function (ev) {
                        var next = times.slice()
                        if (t) next[i] = ev.target.value
                        else next.push(ev.target.value)
                        setReminderTimes(entry.id, next)
                      }}
                      aria-label={(t ? 'Reminder time ' + (i + 1) + ' for ' : 'Reminder time for ') + (entry.routineName || 'routine')}
                      className="px-1.5 py-0.5 rounded border border-[#e5e7ef] bg-white font-bold text-[#1a1d2e] focus:outline-none focus:border-[#8b5cf6] transition-colors"
                      style={{ ...barlow, fontSize: '11px' }}
                    />
                    {t
                      ? (
                        <button
                          onClick={function () { removeReminderTime(entry.id, t) }}
                          className="text-[12px] font-bold text-[#7a8299] hover:text-[#e11d48] transition-colors"
                          style={barlow}
                          aria-label={'Remove the ' + t + ' reminder'}
                        >
                          Clear
                        </button>
                      )
                      : <span className="text-[12px] text-[#7a8299]" style={barlow}>No reminder</span>
                    }
                  </div>
                )
              })}

              {entryTimes(entry).length > 0 && entryTimes(entry).length < maxTimes && (
                <button
                  onClick={function () { addReminderTime(entry.id, nextDefaultTime(entryTimes(entry))) }}
                  className="text-[12px] font-bold text-[#6b7189] hover:text-[#8b5cf6] transition-colors pl-[17px]"
                  style={barlow}
                >
                  + Add another time
                </button>
              )}
            </div>
          </div>
        )
      })}

      {/* Add new entry */}
      {adding && (
        <div className="px-4 py-2.5 bg-[#f8f9fc] border-b border-[#e5e7ef]">
          <select
            value={newRoutine}
            onChange={function (e) { setNewRoutine(e.target.value) }}
            className="w-full px-2.5 py-1.5 rounded-lg border border-[#e5e7ef] text-xs text-[#1a1d2e] bg-white focus:outline-none focus:border-[#8b5cf6] appearance-none transition-colors mb-2"
            style={newRoutine ? {} : { color: '#7a8299' }}
          >
            <option value="" disabled>Pick what to schedule…</option>
            {climbAvailable && <option value={CLIMB_ENTRY_ID}>{CLIMB_ENTRY_NAME} session</option>}
            {availableRoutines.map(function (r) {
              var isHang = r.type === 'hangboard'
              return <option key={r.id} value={r.id}>{r.name}{isHang ? ' (hang)' : ''}</option>
            })}
          </select>

          <div className="flex gap-1 mb-2">
            {DAY_KEYS.map(function (d) {
              var active = newDays.indexOf(d) >= 0
              return (
                <button
                  key={d}
                  onClick={function () { toggleNewDay(d) }}
                  className="flex-1 py-0.5 rounded text-[12px] font-bold transition-colors"
                  style={active
                    ? { background: '#8b5cf6', color: '#fff', ...barlow }
                    : { background: '#f4f5f9', color: '#7a8299', ...barlow }
                  }
                >
                  {DAY_LABELS[d]}
                </button>
              )
            })}
          </div>

          <div className="flex items-center gap-1.5 mb-2">
            <Bell size={11} className="text-[#6b7189] shrink-0" />
            <span className="text-[12px] text-[#6b7189]" style={barlow}>Remind me at</span>
            <input
              type="time"
              value={newRemindAt}
              onChange={function (ev) { setNewRemindAt(ev.target.value) }}
              aria-label="Reminder time"
              className="px-1.5 py-0.5 rounded border border-[#e5e7ef] bg-white font-bold text-[#1a1d2e] focus:outline-none focus:border-[#8b5cf6] transition-colors"
              style={{ ...barlow, fontSize: '11px' }}
            />
            <span className="text-[12px] text-[#7a8299]" style={barlow}>optional</span>
          </div>

          <div className="flex gap-2">
            <button
              onClick={handleAdd}
              disabled={!newRoutine || !newDays.length}
              className="flex-1 py-1.5 rounded-lg text-white text-xs font-bold transition-colors disabled:bg-[#f1f2f6]! disabled:text-[#9aa0b4]!"
              style={{ background: newRoutine && newDays.length ? '#8b5cf6' : '#bbbcc8', ...barlow }}
            >
              Add
            </button>
            <button
              onClick={function () { setAdding(false); setNewRoutine(''); setNewDays([]); setNewRemindAt('') }}
              className="px-3 py-1.5 rounded-lg text-xs font-bold text-[#6b7189] hover:bg-[#f0f1f5] transition-colors"
              style={barlow}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Empty state */}
      {entries.length === 0 && !adding && (
        <div className="px-4 py-4 text-center">
          <p className="text-[12px] text-[#6b7189]">Nothing scheduled yet</p>
        </div>
      )}
    </div>
  )
}
