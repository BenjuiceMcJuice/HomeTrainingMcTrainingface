import { Link } from 'react-router-dom'
import { LEVEL_COLOR, gradeColor, gradeLevel } from '../../lib/stats'
import { GRADE_WINDOW_DAYS, describeDaysAgo } from '../../lib/goals'
import { barlow } from '../../lib/utils'
import WidgetShell from './WidgetShell'
import WidgetMark from './WidgetMark'
import useWidgetWindow from '../../hooks/useWidgetWindow'
import { GradeChart, Legend } from './GradeChart'
import ScoreDots from '../ui/ScoreDots'
import PyramidChart from '../ui/PyramidChart'

const V_GRADES_DASH      = ['V0','V1','V2','V3','V4','V5','V6','V7','V8','V9','V10','V11','V12','V13','V14','V15','V16','V17']
const FRENCH_GRADES_DASH = ['4','5','5+','6a','6a+','6b','6b+','6c','6c+','7a','7a+','7b','7b+','7c','7c+','8a','8a+','8b','8b+','8c','8c+','9a','9a+','9b','9b+','9c']

export { V_GRADES_DASH, FRENCH_GRADES_DASH }

// Shared by the grade bars and their legend
const ACCENT = '#c0622a'

function GradeChip({ grade, gradeSystem }) {
  if (!grade) return null
  return <span className="font-bold" style={{ ...barlow, color: gradeColor(grade, gradeSystem) }}>{grade}</span>
}

export default function LevelCard({ label, logTo, icon, accent, peakStats, currentStats, gradeSystem, goal, goalSends, achievability, reading, daysAgo, widgetKey, editMode }) {
  const Icon = icon
  // The bars carry their own window, defaulting to 90 days, and it persists
  // per card in the profile like every other widget window — flipping to all
  // time used to be undone by the next reload.
  const { window: view, options: viewOptions, setWindow: setView } = useWidgetWindow(widgetKey)

  // Declared before the early return below — hooks must run in the same order
  // on every render, and this component bails out when there is no data.
  if (!peakStats || !peakStats.hasData) return null

  // The header is the pyramid's reading and nothing else (2026-09-13, BTL-B34
  // and Q3). It used to lead with the 90-day *consistent* grade and its level
  // — three attempts, 40% sent — beside a goal line reading the *base*, so one
  // card carried two answers to "what grade am I" under two names. Now: the
  // level word comes from the base, and the sub-row is Base · Best · Flash,
  // all from `currentReading` over the pyramid window. The grade bars below
  // keep their own toggle; they are a chart of the log, not a reading of it.
  const baseGrade  = reading?.base || null
  const bestGrade  = reading?.project || null
  const flashGrade = (() => {
    const tiers = reading?.pyramid?.tiers || []
    for (let i = 0; i < tiers.length; i++) if (tiers[i].flashes > 0) return tiers[i].grade
    return null
  })()
  const level = baseGrade ? gradeLevel(baseGrade, gradeSystem) : null
  const lc    = level ? (LEVEL_COLOR[level] || LEVEL_COLOR.Beginner) : null

  const s = (currentStats?.hasData) ? currentStats : peakStats

  // The pyramid reading for this card's goal, built in Dashboard.jsx so it
  // memoises against the log rather than rebuilding on every widget render.
  const readiness = achievability?.readiness || null


  const shown = (view === '90d' ? currentStats : peakStats) || { hasData: false, gradeMap: {} }

  // "Currently" is the pyramid's base grade — the grade you own — read through
  // the one reader in lib/goals.js, the same call Plan › Goals makes. This card
  // used to reimplement a 90d-consistent-else-all-time fallback of its own,
  // which is exactly the two-readings-of-one-log problem the pyramid spec
  // exists to remove; it also skipped MIN_WINDOW_SESSIONS, so three warm-up V1s
  // could report a V4 climber as V1.
  const currentGrade  = reading?.base || null
  const projectGrade  = reading?.project || null

  // Declared after currentGrade on purpose — it reads it, and `const` in the
  // temporal dead zone throws rather than reading undefined.
  const sendCount    = goalSends || 0
  const reached      = sendCount > 0

  // Days remaining on goal
  const goalDays = (() => {
    if (!goal?.targetDate) return null
    const today  = new Date(); today.setHours(0, 0, 0, 0)
    const target = new Date(goal.targetDate + 'T00:00:00')
    return Math.round((target - today) / 86400000)
  })()

  return (
    <div className="px-4">
      <div className="bg-white rounded-2xl border border-[#e5e7ef] shadow-[0_1px_3px_rgba(26,29,46,0.06)] px-4 py-3 relative">
        {/* The discipline's colour, not the level's — orange for boulder, blue
            for rope, matching the icon inside it, so the two climbing cards
            read apart at a glance. The level colour would fight the icon and
            is already spelled out in the word beside it. */}
        <WidgetShell widgetKey={widgetKey} editMode={editMode} logTo={logTo} logLabel={'Log a ' + label.toLowerCase() + ' session'} accent={accent} header={
          <>
          {/* The headline is the level as a badge and the grade it comes from
              (2026-09-13, Ben): "ADVANCED · 6c" at a glance, in the level's
              colour, the same pill the Friends sheet draws. With no base the
              pill is muted and says so, and Best still shows in its own colour,
              so a card is never blank while there is climbing in the window. */}
          <div className="flex items-center gap-1.5">
            <WidgetMark icon={Icon} accent={accent} />
            <span className="text-[13px] font-bold text-[#3d4258] uppercase tracking-wide" style={barlow}>{label}</span>
            {level ? (
              <>
                <span
                  className="text-[10px] font-black px-1.5 py-0.5 rounded uppercase tracking-wide"
                  style={{ ...barlow, background: lc.bg, color: lc.color }}
                >
                  {level}
                </span>
                <span className="font-black text-base leading-none" style={{ ...barlow, color: lc.color }}>{baseGrade}</span>
              </>
            ) : (
              <span
                className="text-[10px] font-black px-1.5 py-0.5 rounded uppercase tracking-wide"
                style={{ ...barlow, background: '#f4f5f9', color: '#7a8299' }}
              >
                No base yet
              </span>
            )}
          </div>
          <div className="flex items-center flex-wrap gap-x-2 mt-0.5 text-[12px] text-[#6b7189] whitespace-nowrap" style={barlow}>
            {baseGrade  && <span>Base <GradeChip grade={baseGrade} gradeSystem={gradeSystem} /></span>}
            {bestGrade  && <span>Best <GradeChip grade={bestGrade} gradeSystem={gradeSystem} /></span>}
            {flashGrade && <span>Flash <GradeChip grade={flashGrade} gradeSystem={gradeSystem} /></span>}
            {!baseGrade && !bestGrade && (
              <span className="text-[#7a8299] whitespace-normal">{s.total} climbs logged, none in the last {GRADE_WINDOW_DAYS} days</span>
            )}
            {/* Last climbed, in the space the line leaves on the right (Ben,
                2026-12-03). Its own discipline only — a recent boulder session
                must not hide a month off the rope. Skipped when the line above
                already says nothing is recent. */}
            {daysAgo != null && (baseGrade || bestGrade) && (
              <span className="ml-auto shrink-0 text-[#7a8299]" style={barlow}>
                Last climbed <span className="font-bold text-[#6b7189]">{describeDaysAgo(daysAgo)}</span>
              </span>
            )}
          </div>
          {goal && (
            <div className="mt-2 pt-2 border-t border-[#f0f1f5]">
              <div className="flex items-baseline gap-1.5 flex-wrap" style={barlow}>
                <span className="text-[12px] font-bold tracking-widest uppercase" style={{ color: '#7a8299' }}>Goal</span>
                {currentGrade ? (
                  <span className="text-[12px] font-bold" style={{ color: gradeColor(currentGrade, gradeSystem) }}>
                    {currentGrade}
                  </span>
                ) : (
                  <span className="text-[12px]" style={{ color: '#7a8299' }}>
                    no base yet{projectGrade ? ' · best ' + projectGrade : ''}
                  </span>
                )}
                <span style={{ color: '#7a8299' }}>→</span>
                {/* Which kind of goal (spec Q2): send it once, or own it. */}
                <span className="text-[12px]" style={{ color: '#6b7189' }}>
                  {goal.kind === 'become' ? 'own' : 'send'}
                </span>
                <span className="text-xs font-black" style={{ color: '#d97706' }}>{goal.target}</span>
                {goalDays !== null && (
                  <span className="text-[12px] font-bold ml-auto" style={{ color: goalDays < 0 ? '#ef4444' : goalDays <= 7 ? '#ef4444' : goalDays <= 30 ? '#d97706' : '#6b7189' }}>
                    {goalDays < 0 ? 'overdue' : goalDays === 0 ? 'due today!' : goalDays + 'd left'}
                  </span>
                )}
              </div>

              {/* No percentage bar on a grade goal (2026-09-13, BTL-B4). It
                  counted ladder rungs from a `startValue` typed in once and
                  never updated, which assumes progress toward a grade is linear
                  in rungs — the thing the pyramid exists to argue against. It
                  also contradicted the card it sat on: 0% directly above a
                  pyramid reading "Base forming" with three rows populated, which
                  is two readings of one log on one card. The tiers, the
                  readiness label and "log N more X" below say more and are
                  actionable. Weight goals keep their bar; kilograms really are
                  linear. */}

              {/* Spelling out what the count measures — "0 sends" alone read as a
                  judgement rather than a counter, and never said at what grade.
                  The mark rides the end of this line exactly as it rides the
                  weight card's pace line: dots only, no label and no reasons.
                  The words live on the goal, in Plan › Goals (goals spec,
                  "putting the achievability score on screen"). */}
              <div className="flex items-center gap-2 mt-1">
                <p className="text-[12px] min-w-0" style={{ ...barlow, color: reached ? '#2a9d5c' : '#6b7189' }}>
                  {sendCount > 0
                    ? sendCount + (sendCount === 1 ? ' send' : ' sends') + ' at ' + goal.target + ' or harder in the last ' + GRADE_WINDOW_DAYS + ' days'
                    : 'No sends at ' + goal.target + ' or harder in the last ' + GRADE_WINDOW_DAYS + ' days'}
                </p>
                {readiness && (
                  <span className="ml-auto shrink-0">
                    {/* The mark, not the raw readiness: how built the base is,
                        docked if the date is not reachable at this rate. Matches
                        what the weight goal's dots have always meant. The base
                        label below is untouched — moving a deadline must not
                        rewrite a statement about the climbing. */}
                    <ScoreDots
                      score={(achievability && achievability.mark ? achievability.mark : readiness).score}
                      title={
                        achievability && achievability.mark && achievability.mark.reason
                          ? readiness.label + ' — ' + achievability.mark.reason
                          : readiness.label + ' — open the card for the pyramid'
                      }
                    />
                  </span>
                )}
              </div>
            </div>
          )}
          </>
        }>
          <div className="mt-2">
            {/* The goal's pyramid, above the grade bars. Same component and the
                same call as Plan › Goals, so a goal cannot read one way here and
                another there, and the sentences under it all describe the log
                rather than the climber (docs/specs/betalog_data_honesty_spec.md).

                In the body rather than the header because it is a chart, and the
                shell's contract puts charts in the body — the mark on the goal
                line is what a folded card says. */}
            {readiness && readiness.target && (
              <div className="mb-3 pb-3 border-b border-[#f0f1f5]">
                <div className="flex items-center flex-wrap gap-x-1.5 mb-1.5 whitespace-nowrap">
                  <span className="text-[12px] font-bold tracking-widest uppercase" style={{ ...barlow, color: '#7a8299' }}>
                    Pyramid for {readiness.target}
                  </span>
                  <span className="text-[12px] font-bold" style={{ ...barlow, color: accent }}>
                    {readiness.label}
                  </span>
                  {/* No goal: the target is the next rung up, and the card says so
                      rather than letting an implied grade read as a chosen one. */}
                  {achievability.implied && (
                    <span className="text-[12px]" style={{ ...barlow, color: '#7a8299' }}>next up · no goal set</span>
                  )}
                  {achievability.basis && (
                    <span className="text-[12px] text-[#7a8299] ml-auto" style={barlow}>{achievability.basis}</span>
                  )}
                </div>
                <PyramidChart tiers={readiness.tiers} gradeSystem={gradeSystem} />
                {/* One line, not five (2026-09-13, Ben: "too wordy"). The
                    forecast is the answer the dots are read from, so it stays;
                    the evidence, the gap, the steps and the what-if live on
                    the goal itself, one tap away. */}
                {/* The forecast has the full width and the links sit under it —
                    beside them, at 12px, it wrapped to three lines. */}
                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                  {achievability.forecastLine && (
                    <p className="text-[12px] font-bold min-w-0 w-full" style={{
                      ...barlow,
                      color: achievability.forecast && achievability.forecast.onTrack === false
                        ? '#d97706' : '#6b7189',
                    }}>
                      {achievability.forecastLine}
                    </p>
                  )}
                  <a
                    href="/pyramid.html"
                    target="_blank"
                    rel="noopener"
                    className="ml-auto shrink-0 text-[12px] font-bold"
                    style={{ ...barlow, color: '#6b7189' }}
                  >
                    How this works ↗
                  </a>
                  <Link
                    to="/plan"
                    className="shrink-0 text-[12px] font-bold"
                    style={{ ...barlow, color: '#4f7ef8' }}
                  >
                    {goal ? 'View goal →' : 'Set a goal →'}
                  </Link>
                </div>
              </div>
            )}

            {/* The toggle is what tells you which window the bars cover, so it
                stays visible even when the selected one is empty. */}
            <div className="flex items-center gap-0.5 mb-1.5">
              {viewOptions.map(function (key) {
                var active = view === key
                return (
                  <button
                    key={key}
                    onClick={function () { setView(key) }}
                    className="rounded px-1.5 py-0.5 text-[11px] font-bold leading-none transition-colors"
                    style={{
                      ...barlow,
                      background: active ? ACCENT : '#fdf3ec',
                      color:      active ? '#fff' : ACCENT,
                    }}
                  >
                    {key === 'all' ? 'All time' : key}
                  </button>
                )
              })}
            </div>
            {shown.hasData ? (
              <>
                <GradeChart
                  gradeMap={shown.gradeMap}
                  gradeOrder={gradeSystem === 'v' ? V_GRADES_DASH : FRENCH_GRADES_DASH}
                  accentColor={ACCENT}
                  gradeSystem={gradeSystem}
                />
                <Legend accentColor={ACCENT} />
              </>
            ) : (
              <p className="text-[13px] text-[#7a8299]" style={barlow}>
                {view === '90d' ? 'No climbs in the last 90 days' : 'No climbs logged'}
              </p>
            )}
          </div>
        </WidgetShell>
      </div>
    </div>
  )
}
