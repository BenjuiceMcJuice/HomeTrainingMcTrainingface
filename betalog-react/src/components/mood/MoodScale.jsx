import { MOODS } from '../../lib/mood'
import { barlow } from '../../lib/utils'

/**
 * The five moods as one row of buttons, Rough to Great. One colour, not the
 * session feel's green to red: there 5 is the hardest, here it is the best.
 *
 * @param {{ value: number|null, onPick: (score: number) => void, accent: string, large?: boolean }} props
 */
export default function MoodScale({ value, onPick, accent, large }) {
  return (
    <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Mood, 1 to 5">
      {MOODS.map(function (m) {
        var on = value === m.score
        return (
          <button
            key={m.score}
            type="button"
            aria-pressed={on}
            aria-label={m.label + ', ' + m.score + ' of 5'}
            onClick={function () { onPick(m.score) }}
            className={(large ? 'py-5 rounded-2xl' : 'py-2 rounded-xl') + ' border flex flex-col items-center gap-0.5 transition-colors'}
            style={{
              ...barlow,
              borderColor: on ? accent : '#e5e7ef',
              background:  on ? accent : '#fff',
              color:       on ? '#fff' : '#1a1d2e',
            }}
          >
            <span className={(large ? 'text-3xl' : 'text-lg') + ' font-black leading-none'}>{m.score}</span>
            <span className={(large ? 'text-base' : 'text-[13px]') + ' font-bold leading-tight'}>{m.label}</span>
          </button>
        )
      })}
    </div>
  )
}
