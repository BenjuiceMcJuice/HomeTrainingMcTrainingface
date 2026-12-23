/**
 * New versions of the app: finding them, and when to switch (BTL-B184).
 *
 * The worker is cache-first and takes over as soon as it has installed, so the
 * page on screen goes on running the old bundle until it reloads.
 *
 * - **Not touched yet** — the app was only just opened: reload at once. Ben,
 *   2026-09-18, after releases ran a launch late: "I want it automatic".
 * - **In use** — offer a button instead. A reload used to land in the middle of
 *   whatever was on screen, a running hang timer included.
 *
 * A button nobody presses costs nothing: the next launch runs the new version.
 *
 * Browsers only check for a new worker on navigation, and an installed app
 * resumed from the switcher never navigates, so coming back to the foreground
 * asks for a check.
 */

/**
 * What to do when a new worker takes control of the page.
 * @param {boolean} hadWorker  false on a first-ever install, or after a hard
 *   refresh: the page is already running the bundle it just fetched
 * @param {boolean} touched    whether the app has been tapped or typed in since it opened
 * @returns {'nothing'|'reload'|'offer'}
 */
export function onNewWorker(hadWorker, touched) {
  if (!hadWorker) return 'nothing'
  return touched ? 'offer' : 'reload'
}

var ready = false
var listeners = []

/** For `useSyncExternalStore`. */
export function subscribeUpdate(fn) {
  listeners.push(fn)
  return function () { listeners = listeners.filter(function (l) { return l !== fn }) }
}
export function updateReady() { return ready }
export function runUpdate() { window.location.reload() }

/** Register the worker and start watching. Called once, from main.jsx. */
export function startUpdates() {
  if (!('serviceWorker' in navigator)) return
  var touched = false
  function touch() { touched = true }
  window.addEventListener('pointerdown', touch, { capture: true, once: true })
  window.addEventListener('keydown', touch, { capture: true, once: true })

  window.addEventListener('load', function () {
    var hadWorker = !!navigator.serviceWorker.controller
    var reloading = false
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      var what = onNewWorker(hadWorker, touched)
      hadWorker = true
      if (what === 'reload' && !reloading) { reloading = true; runUpdate() }
      if (what === 'offer') { ready = true; listeners.forEach(function (l) { l() }) }
    })
    navigator.serviceWorker.register('/sw.js').then(function (reg) {
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') reg.update().catch(function () {})
      })
    }).catch(function () {})
  })
}
