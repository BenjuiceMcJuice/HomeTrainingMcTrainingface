import { Flame } from 'lucide-react'
import { weekLine } from '../../lib/stats'
import { barlow } from '../../lib/utils'
import ContinueNotice from './ContinueNotice'
import ScheduleNotice from './ScheduleNotice'

/**
 * The top of the Dashboard in one card (BTL-B186): what is open, what is due,
 * and the week in a line. These were up to three boxes, which pushed the first
 * climbing card off the screen. Each row is absent when it has nothing to say,
 * and so is the card.
 *
 * @param {{ sessions: import('../../lib/types').Session[], scheduleEntries: object[] }} props
 */
export default function TodayCard({ sessions, scheduleEntries }) {
  var week = weekLine(sessions)
  return (
    <div className="mx-4 bg-white rounded-2xl border border-[#e5e7ef] shadow-[0_1px_3px_rgba(26,29,46,0.06)] overflow-hidden divide-y divide-[#e5e7ef] empty:hidden">
      <ContinueNotice sessions={sessions} />
      <ScheduleNotice scheduleEntries={scheduleEntries} />
      {week && (
        <div className="flex items-center gap-2.5 px-4 py-2.5">
          <Flame size={16} className="shrink-0" style={{ color: '#ef4444' }} />
          <span className="text-sm font-bold text-[#1a1d2e]" style={barlow}>{week}</span>
        </div>
      )}
    </div>
  )
}
