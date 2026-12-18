import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import useOffPeriods from '../../hooks/useOffPeriods'
import { OFF_KINDS, describePeriod, isOngoing, periodProblem, periodsSince } from '../../lib/offPeriods'

/**
 * Log › Health — off periods. The athlete marks a stretch as ill, injured, away
 * or deloading, so the coach reads a gap as a break (data-honesty spec §3.6).
 */
export default function OffPeriodsCard({ accent }) {
  var { periods, addPeriod, updatePeriod, deletePeriod } = useOffPeriods()

  var barlow   = { fontFamily: "'Barlow Condensed', sans-serif" }
  var labelCls = 'text-[12px] font-bold text-[#6b7189] uppercase tracking-widest'
  var inputCls = 'px-2.5 py-1.5 rounded-lg border border-[#e5e7ef] text-sm text-[#1a1d2e] bg-white focus:outline-none transition-colors'

  var today = new Date().toISOString().slice(0, 10)

  var [adding,     setAdding]     = useState(false)
  var [kind,       setKind]       = useState('')
  var [start,      setStart]      = useState(today)
  var [ongoing,    setOngoing]    = useState(true)
  var [end,        setEnd]        = useState(today)
  var [note,       setNote]       = useState('')
  var [problem,    setProblem]    = useState(null)
  var [confirmDel, setConfirmDel] = useState(null)

  // A year back is plenty on screen; older periods stay in the log.
  var yearAgo = new Date(); yearAgo.setDate(yearAgo.getDate() - 365)
  var shown = periodsSince(periods, yearAgo.toISOString().slice(0, 10))

  function openForm() {
    setKind(''); setStart(today); setOngoing(true); setEnd(today); setNote(''); setProblem(null)
    setAdding(true)
  }

  function save() {
    var p = { kind: kind, start: start, end: ongoing ? null : end }
    var bad = periodProblem(p)
    if (bad) { setProblem(bad); return }
    addPeriod(p.kind, p.start, p.end, note)
    setAdding(false)
  }

  return (
    <div className="bg-white rounded-2xl border border-[#e5e7ef] px-4 pt-3 pb-4 shadow-[0_1px_3px_rgba(26,29,46,0.06)]">
      <p className={labelCls + ' mb-1'} style={barlow}>Off periods</p>
      <p className="text-[12px] text-[#6b7189] leading-snug mb-3">
        Ill, injured, away or deloading. Your coach sees it, so a gap reads as a break, not a drop-off.
      </p>

      {shown.length > 0 && (
        <div className="mb-3 flex flex-col gap-1">
          {shown.map(function (p) {
            var live = isOngoing(p, today)
            return (
              <div key={p.id} className="flex items-center gap-2 py-1">
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-[#1a1d2e]" style={barlow}>{describePeriod(p, today)}</p>
                  {p.note && <p className="text-[12px] text-[#6b7189] truncate">{p.note}</p>}
                </div>
                {live && !p.end && (
                  <button
                    type="button"
                    onClick={function () { updatePeriod(p.id, { end: today }) }}
                    className="px-2 py-1 rounded-lg text-[12px] font-bold border shrink-0"
                    style={{ borderColor: accent, color: accent, ...barlow }}
                  >
                    End today
                  </button>
                )}
                <button
                  type="button"
                  aria-label="Delete"
                  onClick={function () {
                    if (confirmDel === p.id) { deletePeriod(p.id); setConfirmDel(null) }
                    else { setConfirmDel(p.id) }
                  }}
                  className="p-1 rounded-lg transition-colors shrink-0"
                  style={confirmDel === p.id ? { color: '#fff', background: '#e11d48' } : { color: '#7a8299' }}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            )
          })}
        </div>
      )}

      {adding ? (
        <div className="flex flex-col gap-2.5">
          <div className="flex gap-1.5">
            {OFF_KINDS.map(function (k) {
              var on = kind === k.key
              return (
                <button
                  key={k.key}
                  type="button"
                  onClick={function () { setKind(k.key); setProblem(null) }}
                  className="flex-1 py-1.5 rounded-lg border text-xs font-bold transition-colors"
                  style={on ? { borderColor: accent, background: accent + '14', color: '#1a1d2e', ...barlow } : { borderColor: '#e5e7ef', background: '#fff', color: '#6b7189', ...barlow }}
                >
                  {k.label}
                </button>
              )
            })}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[12px] text-[#6b7189] w-10" style={barlow}>From</span>
            <input type="date" className={inputCls + ' flex-1'} value={start} max={today}
              onChange={function (e) { setStart(e.target.value); setProblem(null) }} />
          </div>
          <label className="flex items-center gap-2 text-xs text-[#1a1d2e]" style={barlow}>
            <input type="checkbox" checked={ongoing} onChange={function (e) { setOngoing(e.target.checked); setProblem(null) }}
              className="w-4 h-4 rounded" style={{ accentColor: accent }} />
            Still going on
          </label>
          {!ongoing && (
            <div className="flex items-center gap-2">
              <span className="text-[12px] text-[#6b7189] w-10" style={barlow}>To</span>
              <input type="date" className={inputCls + ' flex-1'} value={end} min={start}
                onChange={function (e) { setEnd(e.target.value); setProblem(null) }} />
            </div>
          )}
          <input className={inputCls} value={note} maxLength={80}
            onChange={function (e) { setNote(e.target.value) }} placeholder="Note (optional) — e.g. a cold, sore wrist" />
          {problem && <p className="text-[12px] text-[#ef4444]" style={barlow}>{problem}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={function () { setAdding(false) }}
              className="flex-1 py-2 rounded-xl text-sm font-bold border border-[#e5e7ef] text-[#6b7189]" style={barlow}>
              Cancel
            </button>
            <button type="button" onClick={save}
              className="flex-1 py-2 rounded-xl text-white text-sm font-bold" style={{ background: accent, ...barlow }}>
              Save
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={openForm}
          className="w-full py-2 rounded-xl text-sm font-bold border transition-colors"
          style={{ borderColor: accent, color: accent, ...barlow }}
        >
          + Mark an off period
        </button>
      )}
    </div>
  )
}
