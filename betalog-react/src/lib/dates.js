/**
 * Dates as the climber's clock reads them.
 *
 * An ISO day (`2026-12-19`) in this app is a local calendar day. Never take one
 * from `toISOString()` — that is the UTC day, so in BST a session logged
 * between midnight and 01:00 was dated yesterday (BTL-B141). Pure, no React.
 */

function pad(n) { return n < 10 ? '0' + n : String(n) }

/** The local calendar day of a Date (or a timestamp), as `YYYY-MM-DD`. */
export function localIso(d) {
  var x = d instanceof Date ? d : new Date(d)
  return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate())
}

/**
 * A day heading for a feed: *Thu 17 Dec*, with the year once it is not this
 * one — two Decembers read the same without it (BTL-B178).
 */
export function dayHeading(iso, todayIso) {
  var opts = { weekday: 'short', day: 'numeric', month: 'short' }
  if (iso.slice(0, 4) !== todayIso.slice(0, 4)) opts.year = 'numeric'
  return new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', opts)
}

/** Today on the device's clock, as `YYYY-MM-DD`. */
export function localToday() {
  return localIso(new Date())
}
