import { useState } from 'react'
import { OFF_KINDS, ILL_WHAT, ILL_HIT, isLocalKind, offKindLabel, periodNote, periodProblem } from '../../lib/offPeriods'
import { localToday } from '../../lib/dates'
import { barlow } from '../../lib/utils'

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
 * An off period's form: the kind, the dates, and what is optional. Adds one, or
 * changes `period`, with the same fields for both.
 *
 * What an Ill period was, how it hit, and the note of an Ill or Injured one are
 * kept on this device (illness detail spec), and the form says so. So a note
 * written under one of those is taken out of the field when the kind becomes
 * Away or Deload, whose note is synced, and put back if the kind goes back.
 *
 * @param {{
 *   period?: import('../../lib/types').OffPeriod,
 *   detail?: import('../../lib/types').OffPeriodDetail,
 *   accent: string,
 *   onSave: (form: {kind: string, start: string, end: string|null, note: string, what: string|null, hit: string|null}) => void,
 *   cancel: import('react').ReactNode,  the button beside Save
 * }} props
 */
export default function OffPeriodForm({ period, detail, accent, onSave, cancel }) {
  var today = localToday()
  var p = period || {}
  var d = detail || {}

  var [kind,    setKind]    = useState(p.kind || '')
  var [start,   setStart]   = useState(p.start || today)
  var [ongoing, setOngoing] = useState(!p.end)
  var [end,     setEnd]     = useState(p.end || today)
  var [what,    setWhat]    = useState(d.what || null)
  var [hit,     setHit]     = useState(d.hit || null)
  var [note,    setNote]    = useState((period && periodNote(p, d)) || '')
  var [kept,    setKept]    = useState('')   // a private note, held while the kind is one that syncs
  var [problem, setProblem] = useState(null)

  var local = isLocalKind(kind)

  function pickKind(next) {
    if (local && !isLocalKind(next)) { setKept(note); setNote('') }
    if (!local && isLocalKind(next) && kept && !note) { setNote(kept); setKept('') }
    setKind(next)
    setProblem(null)
  }

  function save() {
    var form = { kind: kind, start: start, end: ongoing ? null : end, note: note, what: what, hit: hit }
    var bad = periodProblem(form)
    if (bad) { setProblem(bad); return }
    onSave(form)
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex gap-1.5">
        {OFF_KINDS.map(function (k) {
          var on = kind === k.key
          return (
            <button key={k.key} type="button" aria-pressed={on}
              onClick={function () { pickKind(k.key) }}
              className="flex-1 py-1.5 rounded-lg border text-xs font-bold transition-colors"
              style={chipStyle(on, accent)}>
              {k.label}
            </button>
          )
        })}
      </div>
      <div className="flex items-center gap-2">
        <span className="text-[12px] text-[#6b7189] w-10" style={barlow}>From</span>
        <input type="date" aria-label="From" className={inputCls + ' flex-1'} value={start} max={today}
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
          <input type="date" aria-label="To" className={inputCls + ' flex-1'} value={end} min={start}
            onChange={function (e) { setEnd(e.target.value); setProblem(null) }} />
        </div>
      )}
      {kind === 'ill' && (
        <>
          <ChipRow label="What was it" options={ILL_WHAT} value={what} onChange={setWhat} accent={accent} cols />
          <ChipRow label="How it hit" options={ILL_HIT} value={hit} onChange={setHit} accent={accent} />
        </>
      )}
      <input className={inputCls} value={note} maxLength={80} aria-label="Note"
        onChange={function (e) { setNote(e.target.value) }}
        placeholder={local ? 'Note (optional), kept on this phone' : 'Note (optional)'} />
      {local && (
        <p className="text-[12px] text-[#6b7189] leading-snug" style={barlow}>
          Details stay on this device. Your other devices see “{offKindLabel(kind)}” and the dates.
        </p>
      )}
      {problem && <p className="text-[12px] text-[#ef4444]" style={barlow}>{problem}</p>}
      <div className="flex gap-2">
        {cancel}
        <button type="button" onClick={save}
          className="flex-1 py-2 rounded-xl text-white text-sm font-bold" style={{ background: accent, ...barlow }}>
          Save
        </button>
      </div>
    </div>
  )
}
