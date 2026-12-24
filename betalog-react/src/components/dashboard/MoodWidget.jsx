import { useState } from 'react'
import { Smile } from 'lucide-react'
import WidgetShell from './WidgetShell'
import WidgetMark from './WidgetMark'
import TrendTimeline from './TrendTimeline'
import useWidgetWindow from '../../hooks/useWidgetWindow'
import { buildAverageTimeline, WINDOW_BUCKET_MODE } from '../../lib/stats'
import { moodDay, moodLabel, moodOn } from '../../lib/mood'
import { barlow } from '../../lib/utils'

var ACCENT = '#a8478c'

/**
 * Mood on the Dashboard: today's, and the days behind it. Read-only, like every
 * widget; the + goes to Log › Health.
 *
 * A day with no mood is a gap in the line, never a low point and never a guess
 * between its neighbours. The axis is the scale itself, 1 to 5, so a week of
 * Goods sits at Good instead of being stretched to look eventful.
 */
export default function MoodWidget({ log, editMode }) {
  var { window: activeWindow, options, setWindow } = useWidgetWindow('mood')
  var [picked, setPicked] = useState(null)

  var today    = moodOn(log, moodDay(new Date()))
  var mode     = WINDOW_BUCKET_MODE[activeWindow] || 'day'
  var timeline = buildAverageTimeline(log, mode, function (e) { return e.score })
  var buckets  = timeline.buckets.map(function (b) { return Object.assign({}, b, { value: b.avg }) })
  var pickedBucket = picked !== null && buckets[picked] ? buckets[picked] : null

  var line = timeline.count === 0
    ? 'Nothing logged in the last ' + activeWindow
    : pickedBucket
      ? pickedBucket.fullLabel + ' · ' + (pickedBucket.count === 1
        ? pickedBucket.last + ' ' + moodLabel(pickedBucket.last)
        : 'average ' + pickedBucket.avg + ' over ' + pickedBucket.count + ' days')
      : timeline.count + (timeline.count === 1 ? ' day' : ' days') + ' logged'
        + (timeline.count > 1 ? ' · average ' + timeline.avg : '')

  return (
    <div className="px-4">
      <div className="bg-white rounded-2xl border border-[#e5e7ef] shadow-[0_1px_3px_rgba(26,29,46,0.06)] px-4 py-3 relative">
        <WidgetShell widgetKey="mood" editMode={editMode} logTo="mood" logLabel="Log your mood" accent={ACCENT} header={
          <div className="flex items-baseline gap-1.5">
            <WidgetMark icon={Smile} accent={ACCENT} />
            <span className="text-[13px] font-bold text-[#3d4258] uppercase tracking-wide" style={barlow}>Mood</span>
            {today ? (
              <>
                <span className="font-black text-[#1a1d2e] text-lg leading-none" style={barlow}>{today.score}</span>
                <span className="text-[12px] font-bold text-[#6b7189]" style={barlow}>{moodLabel(today.score)}</span>
                <span className="text-[12px] text-[#7a8299]" style={barlow}>today</span>
              </>
            ) : (
              <span className="text-[13px] font-bold text-[#7a8299]" style={barlow}>Not logged today</span>
            )}
          </div>
        }>
          <div className="flex items-center gap-0.5 mt-1.5">
            {options.map(function (w) {
              var active = w === activeWindow
              return (
                <button
                  key={w}
                  onClick={function () { setPicked(null); setWindow(w) }}
                  className="rounded px-1.5 py-0.5 text-[11px] font-bold leading-none transition-colors"
                  style={{ ...barlow, background: active ? ACCENT : ACCENT + '14', color: active ? '#fff' : ACCENT }}
                >
                  {w}
                </button>
              )
            })}
          </div>

          <TrendTimeline
            buckets={buckets}
            accentColor={ACCENT}
            unitLabel="of 5"
            range={[1, 5]}
            breakGaps
            selected={picked}
            onSelect={setPicked}
            gap={mode === 'day' ? 2 : 3}
            labelMode={mode === 'day' ? 'edges' : 'step'}
            labelStep={mode === 'week' ? 3 : 2}
            endLabel="today"
          />

          <p className="text-[13px] mt-1 truncate" style={{ ...barlow, color: pickedBucket ? '#1a1d2e' : '#6b7189' }}>{line}</p>
        </WidgetShell>
      </div>
    </div>
  )
}
