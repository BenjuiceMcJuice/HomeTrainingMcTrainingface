/**
 * How a dashboard widget says what type it is.
 *
 * One rule, from Ben: **every widget the same in style, different by type.** So
 * the mark is one component, not a per-card decision — the shape is identical
 * on all nine cards and only the icon and the accent change. This file is the
 * only place that shape is decided.
 *
 * The icon sits inline at the head of the headline row, in a rounded-square
 * tile of its accent tint. Inline rather than in a column of its own: a 40px
 * circle in its own flex column used to cost 52px off the whole card (see the
 * widget system spec).
 *
 * Until 2026-12-19 this file also held `WidgetEdge` and three other looks —
 * an accent bar down the left edge ('spine'), across the top ('rule'), or a
 * bare icon — behind a VARIANT switch set to 'chip', so they never drew. Removed as dead
 * code (BTL-B143); the stripe is in git history (6d77b69) if BTL-B165, an
 * accent edge on each card, is taken up.
 */
export default function WidgetMark({ icon, accent, size }) {
  var Icon = icon
  var s = size || 14

  // Padding on the SVG itself rather than a wrapping div: it keeps the mark a
  // single inline box, so it sits on the headline's own line without the
  // flex row having to reason about a nested container.
  return (
    <Icon
      size={s}
      className="shrink-0"
      style={{
        color: accent,
        alignSelf: 'center',
        background: accent + '1f',
        padding: 4,
        borderRadius: 7,
        boxSizing: 'content-box',
      }}
    />
  )
}
