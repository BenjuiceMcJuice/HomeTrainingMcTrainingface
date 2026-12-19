import { clsx } from "clsx";
import { twMerge } from "tailwind-merge"
import { localIso } from './dates'

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export const barlow = { fontFamily: "'Barlow Condensed', sans-serif" }

export const daysAgo = (n) => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return localIso(d)
}

export const capitalise = (str) => {
  if (!str) return ''
  return str.charAt(0).toUpperCase() + str.slice(1)
}

export const fmtDuration = (mins) => {
  const h = Math.floor(mins / 60)
  const m = mins % 60
  if (h > 0 && m > 0) return h + 'h ' + m + 'm'
  if (h > 0) return h + 'h'
  return m + 'm'
}

export const fmtDist = (km) => {
  if (km >= 1) return km.toFixed(1) + ' km'
  return Math.round(km * 1000) + ' m'
}

export const sessionDistKm = (s) => {
  if (!s.cardioQuantity || !s.cardioUnit) return null
  if (s.cardioUnit === 'km')    return s.cardioQuantity
  if (s.cardioUnit === 'miles') return +(s.cardioQuantity * 1.609).toFixed(2)
  if (s.cardioUnit === 'm')     return +(s.cardioQuantity / 1000).toFixed(2)
  if (s.cardioUnit === 'lengths' && s.cardioPoolLength)
    return +((s.cardioQuantity * s.cardioPoolLength) / 1000).toFixed(2)
  return null
}

export const jsToScheduleDay = (jsDay) => jsDay === 0 ? 7 : jsDay

/**
 * The element that scrolls. The app shell (`App.jsx`) is a full-height column
 * in which only `<main id="app-scroll">` scrolls, so the window never does;
 * anything that used to call `window.scrollTo` goes through here (BTL-B127).
 * Falls back to the document for the screens outside the shell (sign-in).
 */
export function scrollToTop() {
  var el = document.getElementById('app-scroll')
  if (el) el.scrollTop = 0
  window.scrollTo(0, 0)
}
