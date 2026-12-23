import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import useOffPeriods from '../../hooks/useOffPeriods'
import useCoachKey from '../../hooks/useCoachKey'
import {
  OFF_KINDS, ILL_WHAT, ILL_HIT, describePeriod, isOngoing, isLocalKind, offKindLabel,
  periodNote, periodProblem, periodsSince,
} from '../../lib/offPeriods'
import { localIso, localToday } from '../../lib/dates'

var barlow   = { fontFamily: "'Barlow Condensed', sans-serif" }
var inputCls = 'px-2.5 py-1.5 rounded-lg border border-[#e5e7ef] text-sm text-[#1a1d2e] bg-white focus:outline-none transition-colors'

function chipStyle(on, accent) {
  return on
    ? { borderColor: accent, background: accent + '14', color: '#1a1d2e', ...barlow }
    : { borderColor: '#e5e7ef', background: '#fff', color: '#6b7189', ...barlow }
}

/** One optional choice: tapping the chosen chip again clears it. */
function ChipRow({ label, options, value, onChange, accent, cols }) {
  return (
    <div>
      <p className="text-[12px] text-[#6b7189] mb-1" style={barlow}>{label} <span className="text-[#7a8299]">· optional</span></p>
      <div className={cols ? 'grid grid-cols-3 gap-1.5' : 'flex gap-1.5'}>
        {options.map(function (o) {
          var on = value === o.key
          return (
            <button key={o.key} type="button" aria-pressed={on}
              onClick={function () { onChange(on ? null : o.key) }}
              className={(cols ? '' : 'flex-1 ') + 'py-1.5 rounded-lg border text-xs font-bold transition-colors'}
              style={chipStyle(on, accent)}>
              {o.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/**
 * What an Ill period was, how it hit, and the note. For Ill and Injured the
 * note is kept on this device (illness detail spec), and the card says so.
 */
function DetailFields({ kind, what, hit, note, setWhat, setHit, setNote, accent }) {
  var local = isLocalKind(kind)
  return (
    <>
      {kind === 'ill' && (
        <>
          <ChipRow label="What was it" options={ILL_WHAT} value={what} onChange={setWhat} accent={accent} cols />
          <ChipRow label="How it hit" options={ILL_HIT} value={hit} onChange={setHit} accent={accent} />
        </>
      )}
      <input className={inputCls} value={note} maxLength={80}
        onChange={function (e) { setNote(e.target.value) }}
        placeholder={local ? 'Note (optional), kept on this phone' : 'Note (optional)'} />
      {local && (
        <p className="text-[12px] text-[#6b7189] leading-snug" style={barlow}>
          Details stay on this device. Your other devices see “{offKindLabel(kind)}” and the dates.
        </p>
      )}
    </>
  )
}

function FormButtons({ onCancel, onSave, accent }) {
  return (
    <div className="flex gap-2">
      <button type="button" onClick={onCancel}
        className="flex-1 py-2 rounded-xl text-sm font-bold border border-[#e5e7ef] text-[#6b7189]" style={barlow}>
        Cancel
      </button>
      <button type="button" onClick={onSave}
        className="flex-1 py-2 rounded-xl text-white text-sm font-bold" style={{ background: accent, ...barlow }}>
        Save
      </button>
    </div>
  )
}

/**
 * Log › Health — off periods. The athlete marks a stretch as ill, injured, away
 * or deloading, so the coach reads a gap as a break (data-honesty spec §3.6).
 */
export default function OffPeriodsCard({ accent }) {
  var { periods, details, addPeriod, updatePeriod, setDetail, deletePeriod } = useOffPeriods()

  var labelCls = 'text-[12px] font-bold text-[#6b7189] uppercase tracking-widest'

  var today = localToday()
  var hasCoach = !!useCoachKey().config.key

  var [adding,     setAdding]     = useState(false)
  var [kind,       setKind]       = useState('')
  var [start,      setStart]      = useState(today)
  var [ongoing,    setOngoing]    = useState(true)
  var [end,        setEnd]        = useState(today)
  var [what,       setWhat]       = useState(null)
  var [hit,        setHit]        = useState(null)
  var [note,       setNote]       = useState('')
  var [problem,    setProblem]    = useState(null)
  var [confirmDel, setConfirmDel] = useState(null)
  var [editing,    setEditing]    = useState(null)   // id of the period whose detail is open

  // A year back is plenty on screen; older periods stay in the log.
  var yearAgo = new Date(); yearAgo.setDate(yearAgo.getDate() - 365)
  var shown = periodsSince(periods, localIso(yearAgo))

  function openForm() {
    setKind(''); setStart(today); setOngoing(true); setEnd(today)
    setWhat(null); setHit(null); setNote(''); setProblem(null)
    setEditing(null)
    setAdding(true)
  }

  function openDetail(p) {
    var d = details[p.id] || {}
    setWhat(d.what || null); setHit(d.hit || null); setNote(periodNote(p, d) || '')
    setAdding(false)
    setEditing(p.id)
  }

  function save() {
    var p = { kind: kind, start: start, end: ongoing ? null : end }
    var bad = periodProblem(p)
    if (bad) { setProblem(bad); return }
    addPeriod(p.kind, p.start, p.end, note, { what: what, hit: hit })
    setAdding(false)
  }

  function saveDetail() {
    setDetail(editing, { what: what, hit: hit, note: note })
    setEditing(null)
  }

  return (
    <div className="bg-white rounded-2xl border border-[#e5e7ef] px-4 pt-3 pb-4 shadow-[0_1px_3px_rgba(26,29,46,0.06)]">
      <p className={labelCls + ' mb-1'} style={barlow}>Off periods</p>
      <p className="text-[12px] text-[#6b7189] leading-snug mb-3">
        {hasCoach
          ? 'Ill, injured, away or deloading. Your coach sees it, so a gap reads as a break, not a drop-off.'
          : 'Ill, injured, away or deloading, so a gap in your log has its reason beside it.'}
      </p>

      {shown.length > 0 && (
        <div className="mb-3 flex flex-col gap-1">
          {shown.map(function (p) {
            var live   = isOngoing(p, today)
            var detail = details[p.id]
            var pNote  = periodNote(p, detail)
            var local  = isLocalKind(p.kind)
            // A nudge to say more, on the rows that can: what an illness was, or an injury's note.
            var hint = p.kind === 'ill' && !(detail && (detail.what || detail.hit)) ? 'Add what it was'
              : p.kind === 'injured' && !pNote ? 'Add a note' : null
            var text = (
              <>
                <p className="text-xs font-semibold text-[#1a1d2e]" style={barlow}>{describePeriod(p, today, detail)}</p>
                {pNote && <p className="text-[12px] text-[#6b7189] truncate">{pNote}</p>}
                {hint && editing !== p.id && (
                  <p className="text-[12px] font-bold" style={{ color: accent, ...barlow }}>{hint}</p>
                )}
              </>
            )
            return (
              <div key={p.id}>
                <div className="flex items-center gap-2 py-1">
                  {local ? (
                    <button type="button" className="flex-1 min-w-0 text-left"
                      aria-label={'Details of ' + describePeriod(p, today, detail)}
                      onClick={function () { editing === p.id ? setEditing(null) : openDetail(p) }}>
                      {text}
                    </button>
                  ) : (
                    <div className="flex-1 min-w-0">{text}</div>
                  )}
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
                      if (confirmDel === p.id) { deletePeriod(p.id); setConfirmDel(null); if (editing === p.id) setEditing(null) }
                      else { setConfirmDel(p.id) }
                    }}
                    className="p-1 rounded-lg transition-colors shrink-0"
                    style={confirmDel === p.id ? { color: '#fff', background: '#e11d48' } : { color: '#7a8299' }}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
                {editing === p.id && (
                  <div className="flex flex-col gap-2.5 pt-1 pb-2">
                    <DetailFields kind={p.kind} what={what} hit={hit} note={note}
                      setWhat={setWhat} setHit={setHit} setNote={setNote} accent={accent} />
                    <FormButtons onCancel={function () { setEditing(null) }} onSave={saveDetail} accent={accent} />
                  </div>
                )}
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
                  style={chipStyle(on, accent)}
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
          <DetailFields kind={kind} what={what} hit={hit} note={note}
            setWhat={setWhat} setHit={setHit} setNote={setNote} accent={accent} />
          {problem && <p className="text-[12px] text-[#ef4444]" style={barlow}>{problem}</p>}
          <FormButtons onCancel={function () { setAdding(false) }} onSave={save} accent={accent} />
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
