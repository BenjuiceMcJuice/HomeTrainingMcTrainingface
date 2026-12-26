import { useState, useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useData } from '../../App'
import useMood from '../../hooks/useMood'
import Layer from '../ui/Layer'
import MoodScale from './MoodScale'
import { MOOD_ENTRY_ID, MOOD_QUESTION, moodDay, shouldAskMood } from '../../lib/mood'
import { openLayers } from '../../lib/layers'
import { barlow } from '../../lib/utils'

var ACCENT = '#2a9d5c'

/**
 * The daily question, for whoever switched it on in Log › Health. Mounted once
 * the log has loaded.
 *
 * It decides as the app opens, on the first paint, and again when an installed
 * app comes back to the foreground, which is how most days start on a phone. It
 * never decides in between, so finishing a session does not bring it up.
 *
 * It covers the whole screen on purpose: a sheet would leave the Shameometer
 * showing above it, and the answer should come before the score.
 *
 * Reached by tapping the daily notification, it sits over Log › Health, where
 * nothing is left to do once it is answered or skipped: it goes on to the
 * Dashboard (BTL-B195). Otherwise it leaves the app on the page it was on.
 */
export default function MoodPrompt() {
  var { data } = useData()
  var { pathname, search } = useLocation()
  var navigate = useNavigate()
  var { logMood, skipDay } = useMood()

  // The day being asked about, or null. Held from the moment of asking, so an
  // answer given after 04:00 still belongs to the day the question was for.
  var [day, setDay] = useState(function () {
    var d = new Date()
    return shouldAskMood(data, d, pathname) ? moodDay(d) : null
  })

  // Did the notification bring us here? Its link is rewritten to /log at once
  // (Log.jsx), so it is noted as it passes.
  var reminded = useRef(false)
  useEffect(function () {
    if (new URLSearchParams(search).get('routine') === MOOD_ENTRY_ID) reminded.current = true
    else if (pathname !== '/log') reminded.current = false
  }, [pathname, search])

  var latest = useRef(null)
  useEffect(function () { latest.current = { data: data, pathname: pathname, asking: !!day } })
  useEffect(function () {
    function onVisible() {
      if (document.visibilityState !== 'visible') {
        // An older tap says nothing about the next time the app is opened.
        if (!latest.current.asking) reminded.current = false
        return
      }
      var d = new Date()
      // Re-decided from scratch: a question left open overnight becomes today's.
      setDay(shouldAskMood(latest.current.data, d, latest.current.pathname) ? moodDay(d) : null)
    }
    document.addEventListener('visibilitychange', onVisible)
    return function () { document.removeEventListener('visibilitychange', onVisible) }
  }, [])

  function done() {
    setDay(null)
    // This is one layer; with a second, a sheet on Log is half filled in.
    if (reminded.current && openLayers() <= 1) navigate('/', { replace: true })
    reminded.current = false
  }

  if (!day) return null

  return (
    <Layer>
      <div role="dialog" aria-modal="true" aria-label={MOOD_QUESTION}
        className="fixed inset-0 z-[84] bg-[#eceef3] flex flex-col justify-center px-4">
        <div className="w-full max-w-md mx-auto">
          <p className="font-black text-[#1a1d2e] text-center mb-6" style={{ ...barlow, fontSize: '28px', letterSpacing: '-0.2px' }}>
            {MOOD_QUESTION}
          </p>
          <MoodScale value={null} accent={ACCENT} large onPick={function (score) { logMood(day, score); done() }} />
          <button
            type="button"
            onClick={function () { skipDay(day); done() }}
            className="block mx-auto mt-6 px-8 py-3 text-base font-bold text-[#6b7189]"
            style={barlow}
          >
            Skip
          </button>
        </div>
      </div>
    </Layer>
  )
}
