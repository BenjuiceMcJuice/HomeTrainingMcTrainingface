import { useState } from 'react'
import { X, Trash2 } from 'lucide-react'
import useMood from '../../hooks/useMood'
import MoodScale from '../mood/MoodScale'
import Layer from '../ui/Layer'
import { moodDay, moodOn } from '../../lib/mood'
import { barlow } from '../../lib/utils'

var accent = '#4f7ef8'

/**
 * Bottom sheet for correcting one day's mood, opened from History. The same
 * shape as WeightEditSheet. A day holds one mood, so it will not move onto a day
 * that already has one.
 *
 * @param {{ entry: import('../../lib/types').MoodEntry, onClose: () => void }} props
 */
export default function MoodEditSheet({ entry, onClose }) {
  var { log, updateMood, removeMood } = useMood()
  var [score, setScore] = useState(entry.score)
  var [date,  setDate]  = useState(entry.date)
  var [confirmDelete, setConfirmDelete] = useState(false)

  var today  = moodDay(new Date())
  var taken  = date !== entry.date && !!moodOn(log, date)
  var future = date > today
  var canSave = !!date && !taken && !future

  function handleSave() {
    if (!canSave) return
    if (score !== entry.score || date !== entry.date) updateMood(entry.date, date, score)
    onClose()
  }

  function handleDelete() {
    if (!confirmDelete) { setConfirmDelete(true); return }
    removeMood(entry.date)
    onClose()
  }

  var labelCls = 'text-[12px] font-bold text-[#6b7189] uppercase tracking-widest mb-2'

  return (
    <Layer>
      <div className="fixed inset-0 z-50 flex flex-col justify-end">
        <div className="absolute inset-0 bg-black/40" onClick={onClose} />

        <div className="relative bg-white rounded-t-2xl flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#e5e7ef] shrink-0">
            <p className="font-black text-[#1a1d2e] text-[20px]" style={barlow}>Edit Mood</p>
            <button onClick={onClose} aria-label="Close" className="p-2 rounded-xl text-[#6b7189] hover:bg-[#f4f5f9] transition-colors">
              <X size={20} />
            </button>
          </div>

          <div className="px-4 py-4 flex flex-col gap-4">
            <div>
              <p className={labelCls} style={barlow}>Mood</p>
              <MoodScale value={score} accent={accent} onPick={setScore} />
            </div>
            <div>
              <p className={labelCls} style={barlow}>Date</p>
              <input
                type="date"
                aria-label="Date"
                value={date}
                max={today}
                onChange={function (e) { setDate(e.target.value) }}
                className="w-full px-3 py-2 rounded-xl border border-[#e5e7ef] text-sm text-[#1a1d2e] focus:outline-none transition-colors bg-white"
              />
              {(taken || future) && (
                <p className="text-[13px] text-[#e11d48] mt-1.5" style={barlow}>
                  {taken ? 'That day already has a mood.' : 'That day has not happened yet.'}
                </p>
              )}
            </div>
          </div>

          <div
            className="shrink-0 border-t border-[#e5e7ef] bg-white px-4 pt-3 flex gap-2"
            style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom))' }}
          >
            <button
              type="button"
              onClick={handleDelete}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border text-sm font-semibold transition-colors shrink-0"
              style={confirmDelete
                ? { ...barlow, background: '#e11d48', borderColor: '#e11d48', color: '#fff' }
                : { ...barlow, background: '#fff5f5', borderColor: '#fee2e2', color: '#e11d48' }}
            >
              <Trash2 size={14} />
              {confirmDelete ? 'Confirm delete' : 'Delete'}
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={!canSave}
              className="flex-1 py-2.5 rounded-xl text-white text-[15px] font-bold disabled:opacity-40"
              style={{ ...barlow, background: accent }}
            >
              Save changes
            </button>
          </div>
        </div>
      </div>
    </Layer>
  )
}
