/**
 * BetaLog — the order of the Dashboard's widgets. Pure.
 *
 * Climbing first (BTL-B186): it opened on the Shameometer and Cardio, with the
 * first climbing card at the bottom edge of a phone. The default only reaches
 * an account that has never dragged a widget; a saved order is the climber's.
 */
export var DEFAULT_WIDGET_ORDER = [
  'boulderLevel', 'ropeLevel', 'activityCalendar', 'shameometer',
  'cardioStats', 'alcoholFree', 'coachTip', 'weight', 'mood',
]

/**
 * @param {string[]|null|undefined} stored  `profile.widgetOrder`
 * @returns {string[]} every widget once: the saved order, without widgets that
 *   no longer exist, then any that have been added since
 */
export function orderWidgets(stored) {
  if (!Array.isArray(stored)) return DEFAULT_WIDGET_ORDER
  var kept = stored.filter(function (k) { return DEFAULT_WIDGET_ORDER.indexOf(k) !== -1 })
  return kept.concat(DEFAULT_WIDGET_ORDER.filter(function (k) { return kept.indexOf(k) === -1 }))
}
