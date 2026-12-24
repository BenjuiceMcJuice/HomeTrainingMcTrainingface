import { useNavigate } from 'react-router-dom'
import { ChevronDown, ChevronUp, Plus } from 'lucide-react'
import useProfile from '../../hooks/useProfile'
import { isCollapsed, toggleCollapsed } from '../../lib/widgetCollapse'

/**
 * Shared collapsible shell for dashboard widgets.
 *
 * The contract (docs/specs/betalog_ia_declutter_spec.md):
 *
 * 1. Collapsed still says something — the `header` stays visible, so folding
 *    hides detail, never the answer. A widget that goes blank when collapsed has
 *    its summary in the wrong place.
 * 2. State persists in `profile.widgetCollapsed`, beside `dashWidgets` and
 *    `widgetOrder`, so it syncs across devices for free.
 * 3. Chart-heavy widgets default collapsed, glanceable ones expanded.
 * 4. Collapse is disabled in edit mode, so a tap meant for the drag handle
 *    can't fold the card.
 * 5. **A widget may offer a `preview`** — a compact stand-in for the body,
 *    rendered *only while collapsed* and **inside the header row**, between the
 *    headline and the chevron. Contract 1 says collapsed must still say
 *    something; a preview is how a chart widget says it in a glyph rather than
 *    in words. In the row rather than under it is the whole point: a folded
 *    card stays one line tall, which is what folding was for. So it must be
 *    small enough to sit in a 44px row, read-only and non-interactive for the
 *    same reason the header is, and must not repeat what the header says.
 *    Because that last part cuts both ways, `header` may be a function of
 *    `collapsed` — the Shameometer drops its "↑ 31 vs last wk" when folded,
 *    since the dial that replaces it carries last week as a ghost mark, and on
 *    a 320px phone the two together wrap the row onto three lines.
 *
 * The shell sits *inside* each card's own chrome rather than providing it —
 * the cards have different borders and padding, and unifying that is a visual
 * change this phase deliberately doesn't make.
 *
 * **The whole header row is the tap target** (widget system spec, phase A).
 * The 16px chevron with `p-1` around it was a ~24px target, well under the
 * ~44px wanted for touch; `ActivityCalendar` used to toggle from its whole
 * header and lost that in the declutter. The row is a real `<button>`, so
 * `header` must contain no interactive elements of its own — nested buttons are
 * invalid HTML and ambiguous to tap. Anything that changes the detail belongs
 * at the top of the body, next to what it changes.
 *
 * **The + goes to this widget's place on Log** (`logTo`, handled by Log.jsx), on
 * every widget that has something to log and on no other. It is a sibling laid
 * over a space the header leaves for it, never a button inside the header's own.
 */

export default function WidgetShell({ widgetKey, header, preview, editMode, headerClassName, className, logTo, logLabel, accent, children }) {
  var navigate = useNavigate()
  var { profile, saveProfile } = useProfile()
  var collapsed = isCollapsed(profile, widgetKey)

  function toggle() {
    saveProfile({ widgetCollapsed: toggleCollapsed(profile, widgetKey) })
  }

  var rowClass = 'flex items-start gap-2 ' + (headerClassName || '')
  var headerNode = typeof header === 'function' ? header(collapsed) : header

  return (
    <div className={'relative ' + (className || '')}>
      {editMode ? (
        <div className={rowClass}>
          <div className="flex-1 min-w-0">{headerNode}</div>
        </div>
      ) : (
        <button
          type="button"
          onClick={toggle}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Expand' : 'Collapse'}
          className={'group w-full text-left min-h-[44px] ' + rowClass}
        >
          <div className="flex-1 min-w-0">{headerNode}</div>
          {collapsed && preview && (
            <span className="shrink-0 self-center">{preview}</span>
          )}
          {logTo && <span className="shrink-0 w-7" />}
          {/* Decorative: the row around it is the control, so the chevron is a
              span. Hover still lights it up, from the row. */}
          <span className="shrink-0 -mr-1 -mt-0.5 p-1 rounded-lg transition-colors group-hover:bg-[#f4f5f9]">
            {collapsed
              ? <ChevronDown size={16} className="text-[#7a8299]" />
              : <ChevronUp   size={16} className="text-[#7a8299]" />}
          </span>
        </button>
      )}
      {/* 28px to look at, 44px to hit; it stops where the chevron starts. */}
      {logTo && !editMode && (
        <button
          type="button"
          aria-label={logLabel}
          onClick={function () { navigate('/log', { state: { logTo: logTo } }) }}
          className="absolute -top-[10px] right-5 w-11 h-11 flex items-center justify-center"
        >
          <span className="w-7 h-7 rounded-[9px] flex items-center justify-center" style={{ background: accent + '18', color: accent }}>
            <Plus size={17} strokeWidth={2.75} />
          </span>
        </button>
      )}
      {!collapsed && children}
    </div>
  )
}
