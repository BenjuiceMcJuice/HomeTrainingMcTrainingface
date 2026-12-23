import { useMemo } from 'react'
import { X, Trophy, TrendingUp } from 'lucide-react'
import useSessions from '../../hooks/useSessions'
import useGoals from '../../hooks/useGoals'
import { sessionRecap } from '../../lib/recap'
import { sessionVenue } from '../../lib/sessions'
import { barlow } from '../../lib/utils'
import Layer from '../ui/Layer'
import SessionCoach from './SessionCoach'

/**
 * What a climb session changed, shown as it is finished (BTL-B182) — *Done* on
 * the logger, *Finish* on Log and the Dashboard. The facts need no key and no
 * signal; the coach underneath needs both.
 *
 * @param {{ session: import('../../lib/types').Session | null, onClose: () => void }} props
 */
export default function RecapSheet({ session, onClose }) {
  if (!session) return null
  return <Recap key={session.id} session={session} onClose={onClose} />
}

function Recap({ session, onClose }) {
  var { sessions } = useSessions()
  var { goals } = useGoals()
  var recap = useMemo(function () { return sessionRecap(session, sessions, goals) }, [session, sessions, goals])
  var venue = sessionVenue(session)

  return (
    <Layer>
      <div className="fixed inset-0 z-50 flex flex-col justify-end">
        <div className="absolute inset-0 bg-black/40" onClick={onClose} />
        <div role="dialog" aria-modal="true" aria-label="Session saved" className="relative bg-white rounded-t-2xl flex flex-col" style={{ maxHeight: '92vh' }}>
          <div className="flex items-start justify-between gap-3 px-4 pt-4 pb-3 shrink-0">
            <div className="min-w-0">
              <p className="font-black text-[#1a1d2e] leading-tight" style={{ ...barlow, fontSize: '20px' }}>Session saved</p>
              {venue && <p className="text-xs text-[#6b7189] mt-0.5 truncate">{venue}</p>}
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="p-2 -mt-1 rounded-xl text-[#6b7189] hover:bg-[#f4f5f9] shrink-0">
              <X size={20} />
            </button>
          </div>

          <div className="overflow-y-auto flex-1 px-4 pb-3 flex flex-col gap-4">
            <p className="text-base font-bold text-[#1a1d2e]" style={barlow}>{recap.summary}</p>
            {recap.lines.length > 0 && (
              <ul className="flex flex-col gap-2">
                {recap.lines.map(function (l) {
                  var goal = l.kind === 'goal'
                  var Icon = goal ? Trophy : TrendingUp
                  var color = goal ? '#c0622a' : '#2a9d5c'
                  return (
                    <li key={l.text} className="flex items-start gap-2.5 text-sm font-semibold text-[#1a1d2e]">
                      <Icon size={16} className="shrink-0 mt-0.5" style={{ color: color }} />
                      {l.text}
                    </li>
                  )
                })}
              </ul>
            )}
            <SessionCoach session={session} />
          </div>

          <div className="shrink-0 px-4 pt-2 pb-6">
            <button type="button" onClick={onClose} className="w-full h-12 rounded-xl text-base font-bold text-white" style={{ ...barlow, background: '#2a9d5c' }}>
              Close
            </button>
          </div>
        </div>
      </div>
    </Layer>
  )
}
