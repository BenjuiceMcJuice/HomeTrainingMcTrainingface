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
