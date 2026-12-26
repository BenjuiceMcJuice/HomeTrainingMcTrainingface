import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import useOffPeriods from '../../hooks/useOffPeriods'
import useCoachKey from '../../hooks/useCoachKey'
import OffPeriodForm from './OffPeriodForm'
import { describePeriod, isOngoing, periodNote, periodsSince } from '../../lib/offPeriods'
import { localIso, localToday } from '../../lib/dates'
import { barlow } from '../../lib/utils'

function CancelButton({ onClick }) {
  return (
    <button type="button" onClick={onClick}
      className="flex-1 py-2 rounded-xl text-sm font-bold border border-[#e5e7ef] text-[#6b7189]" style={barlow}>
      Cancel
    </button>
  )
}

/**
 * Log › Health — off periods. The athlete marks a stretch as ill, injured, away
 * or deloading, so the coach reads a gap as a break (data-honesty spec §3.6).
 * Tapping one opens it to change.
 */
export default function OffPeriodsCard({ accent }) {
  var { periods, details, addPeriod, editPeriod, endPeriod, deletePeriod } = useOffPeriods()

  var labelCls = 'text-[12px] font-bold text-[#6b7189] uppercase tracking-widest'

  var today = localToday()
  var hasCoach = !!useCoachKey().config.key

  var [adding,     setAdding]     = useState(false)
  var [confirmDel, setConfirmDel] = useState(null)
  var [editing,    setEditing]    = useState(null)   // id of the period whose form is open

  // A year back is plenty on screen; older periods stay in the log.
  var yearAgo = new Date(); yearAgo.setDate(yearAgo.getDate() - 365)
  var shown = periodsSince(periods, localIso(yearAgo))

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
                  <button type="button" className="flex-1 min-w-0 text-left"
                    aria-label={'Edit ' + describePeriod(p, today, detail)}
                    aria-expanded={editing === p.id}
                    onClick={function () { setAdding(false); setEditing(editing === p.id ? null : p.id) }}>
                    {text}
                  </button>
                  {live && !p.end && (
                    <button
                      type="button"
                      onClick={function () { endPeriod(p.id, today); if (editing === p.id) setEditing(null) }}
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
                  <div className="pt-1 pb-3">
                    <OffPeriodForm period={p} detail={detail} accent={accent}
                      onSave={function (form) { editPeriod(p.id, form); setEditing(null) }}
                      cancel={<CancelButton onClick={function () { setEditing(null) }} />} />
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {adding ? (
        <OffPeriodForm accent={accent}
          onSave={function (form) { addPeriod(form); setAdding(false) }}
          cancel={<CancelButton onClick={function () { setAdding(false) }} />} />
      ) : (
        <button
          type="button"
          onClick={function () { setEditing(null); setAdding(true) }}
          className="w-full py-2 rounded-xl text-sm font-bold border transition-colors"
          style={{ borderColor: accent, color: accent, ...barlow }}
        >
          + Mark an off period
        </button>
      )}
    </div>
  )
}
