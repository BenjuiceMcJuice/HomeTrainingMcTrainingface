import { useState } from 'react'
import { X, Trash2 } from 'lucide-react'
import useOffPeriods from '../../hooks/useOffPeriods'
import OffPeriodForm from './OffPeriodForm'
import Layer from '../ui/Layer'
import { barlow } from '../../lib/utils'

/**
 * Bottom sheet for changing one off period, opened from History. The form is
 * the one on Log › Health.
 *
 * @param {{ period: import('../../lib/types').OffPeriod, onClose: () => void }} props
 */
export default function OffPeriodEditSheet({ period, onClose }) {
  var { details, editPeriod, deletePeriod } = useOffPeriods()
  var [confirmDelete, setConfirmDelete] = useState(false)

  function handleDelete() {
    if (!confirmDelete) { setConfirmDelete(true); return }
    deletePeriod(period.id)
    onClose()
  }

  return (
    <Layer>
      <div className="fixed inset-0 z-50 flex flex-col justify-end">
        <div className="absolute inset-0 bg-black/40" onClick={onClose} />

        <div className="relative bg-white rounded-t-2xl flex flex-col max-h-[92vh]">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#e5e7ef] shrink-0">
            <p className="font-black text-[#1a1d2e] text-[20px]" style={barlow}>Edit Off Period</p>
            <button onClick={onClose} aria-label="Close" className="p-2 rounded-xl text-[#6b7189] hover:bg-[#f4f5f9] transition-colors">
              <X size={20} />
            </button>
          </div>

          <div className="px-4 pt-4 overflow-y-auto" style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom))' }}>
            <OffPeriodForm period={period} detail={details[period.id]} accent="#4f7ef8"
              onSave={function (form) { editPeriod(period.id, form); onClose() }}
              cancel={
                <button type="button" onClick={handleDelete}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl border text-sm font-bold transition-colors shrink-0"
                  style={confirmDelete
                    ? { ...barlow, background: '#e11d48', borderColor: '#e11d48', color: '#fff' }
                    : { ...barlow, background: '#fff5f5', borderColor: '#fee2e2', color: '#e11d48' }}>
                  <Trash2 size={14} />
                  {confirmDelete ? 'Confirm delete' : 'Delete'}
                </button>
              } />
          </div>
        </div>
      </div>
    </Layer>
  )
}
