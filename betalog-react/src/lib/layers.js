/**
 * How many layers (ui/Layer.jsx) are on screen: sheets, dialogs, the timer. For
 * code that must not change the page underneath one that somebody is using.
 */
var open = 0

/** Count one layer; returns the undo, so it is an effect as it stands. */
export function trackLayer() {
  open += 1
  return function () { open -= 1 }
}

export function openLayers() { return open }

/**
 * Pages in the middle of something that leaving would lose: a hang under way, or
 * finished and not saved. A tapped notification does not take the app elsewhere
 * while one is held (BTL-B194).
 */
var holds = 0

/** Hold the page; returns the release. */
export function holdPage() {
  holds += 1
  return function () { holds -= 1 }
}

export function pageHeld() { return holds > 0 }
