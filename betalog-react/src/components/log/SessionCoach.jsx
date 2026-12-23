import { Loader2, MessageCircle } from 'lucide-react'
import useSessionCoach from '../../hooks/useSessionCoach'
import { getPersona } from '../../lib/coach'
import { barlow } from '../../lib/utils'

/**
 * The coach on one session: a button to ask, then the answer, which stays with
 * the session on this device. On the recap and in History's detail sheet.
 * Renders nothing without a working key (BTL-B183).
 *
 * @param {{ session: import('../../lib/types').Session }} props
 */
export default function SessionCoach({ session }) {
  var { ready, canAsk, persona, answer, loading, error, ask } = useSessionCoach(session)

  // A key refused just now takes the rest away; the line saying so stays.
  if (!ready) return error ? <p className="text-[13px] text-[#dc2626] leading-snug">{error}</p> : null
  if (!answer && !canAsk) return null

  var said = answer ? getPersona(answer.persona) : null

  return (
    <div className="flex flex-col gap-2">
      {answer && (
        <div className="rounded-xl border-l-[3px] bg-[#f8f9fc] px-3 py-2.5" style={{ borderLeftColor: said.color }}>
          <p className="text-[12px] font-bold uppercase tracking-wide mb-1" style={{ ...barlow, color: said.color }}>{said.name}</p>
          <p className="text-sm text-[#1a1d2e] leading-relaxed">{answer.comment}</p>
          {answer.next && (
            <p className="text-sm text-[#1a1d2e] leading-relaxed mt-2">
              <span className="font-bold" style={barlow}>Next: </span>{answer.next}
            </p>
          )}
        </div>
      )}
      {error && <p className="text-[13px] text-[#dc2626] leading-snug">{error}</p>}
      {canAsk && (
        <button
          type="button"
          onClick={ask}
          disabled={loading}
          className={'w-full rounded-xl text-sm font-bold flex items-center justify-center gap-2 border ' + (answer ? 'h-11' : 'h-12')}
          style={{ ...barlow, borderColor: persona.color + '55', color: persona.color, background: persona.color + '0d' }}
        >
          {loading ? <Loader2 size={16} className="animate-spin" /> : <MessageCircle size={16} />}
          {loading ? persona.name + ' is thinking…' : answer ? 'Ask ' + persona.name + ' again' : 'Ask ' + persona.name + ' about it'}
        </button>
      )}
    </div>
  )
}
