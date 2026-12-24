import useMood from '../../hooks/useMood'
import usePush from '../../hooks/usePush'
import MoodScale from '../mood/MoodScale'
import { MOOD_QUESTION, MOOD_REMIND_DEFAULT, moodDay, moodOn } from '../../lib/mood'
import { detectEnv, shouldOfferPush } from '../../lib/push'
import { isValidRemindAt } from '../../lib/reminders'
import { barlow } from '../../lib/utils'

/**
 * Log › Health — mood. One tap for today, and the switches for the daily question
 * and its notification (mood log spec). Like weight, this is only where today's
 * goes in: the Dashboard widget shows it, and History corrects an older one.
 */
export default function MoodCard({ accent }) {
  var { log, prompt, logMood, setAsking, setRemindTime } = useMood()
  var push = usePush()
  var remindOn = push.enabled && !!prompt.remindTime

  // Turning it on may raise the phone's one permission prompt, which has to come
  // straight from this tap. The time is kept only once notifications are on.
  function toggleReminder(on) {
    if (!on) { setRemindTime(null); return }
    if (push.enabled) { setRemindTime(MOOD_REMIND_DEFAULT); return }
    push.enable().then(function (sub) { if (sub) setRemindTime(MOOD_REMIND_DEFAULT) })
  }

  var day   = moodDay(new Date())
  var entry = moodOn(log, day)

  return (
    <div className="bg-white rounded-2xl border border-[#e5e7ef] px-4 pt-3 pb-4 shadow-[0_1px_3px_rgba(26,29,46,0.06)]">
      <p className="text-[12px] font-bold text-[#6b7189] uppercase tracking-widest mb-1" style={barlow}>Mood</p>
      <p className="text-sm text-[#1a1d2e] mb-2" style={barlow}>{MOOD_QUESTION}</p>

      <MoodScale value={entry ? entry.score : null} accent={accent} onPick={function (score) { logMood(day, score) }} />

      <label className="flex items-center gap-2 mt-3 text-sm text-[#1a1d2e]" style={barlow}>
        <input type="checkbox" checked={!!prompt.on} onChange={function (e) { setAsking(e.target.checked) }}
          className="w-4 h-4 rounded" style={{ accentColor: accent }} />
        Ask me when I first open the app each day
      </label>
      {shouldOfferPush(detectEnv(), push.configured) && (
        push.support === 'needs-install' ? (
          <p className="text-[12px] text-[#6b7189] leading-snug mt-2" style={barlow}>
            Add BetaLog to your Home Screen to get a daily notification too.
          </p>
        ) : (
          <div className="flex items-center gap-2 mt-2 min-h-8">
            <label className="flex items-center gap-2 text-sm text-[#1a1d2e]" style={barlow}>
              <input type="checkbox" checked={remindOn} disabled={push.busy}
                onChange={function (e) { toggleReminder(e.target.checked) }}
                className="w-4 h-4 rounded" style={{ accentColor: accent }} />
              {push.busy ? 'Turning on…' : 'Send me a notification'}
            </label>
            {remindOn && (
              <input type="time" aria-label="Notification time" value={prompt.remindTime}
                onChange={function (e) { if (isValidRemindAt(e.target.value)) setRemindTime(e.target.value) }}
                className="ml-auto px-2 py-1 rounded-lg border border-[#e5e7ef] text-sm text-[#1a1d2e] bg-white" />
            )}
          </div>
        )
      )}
      {push.error && <p className="text-[12px] text-[#e11d48] leading-snug mt-1" style={barlow}>{push.error}</p>}
      <p className="text-[12px] text-[#6b7189] leading-snug mt-1.5" style={barlow}>
        Mood stays on this phone. Export JSON in Settings is its backup.
      </p>
    </div>
  )
}
