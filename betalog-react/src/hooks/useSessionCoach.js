import { useState } from 'react'
import { useData } from '../App'
import useSessions from './useSessions'
import useCoachKey from './useCoachKey'
import Storage from '../lib/storage'
import { getPersona, buildContext, askCoach, coachErrorMessage, sessionPrompt, parseSessionAnswer } from '../lib/coach'
import { sessionRecap, sessionBackground } from '../lib/recap'
import { dueDates } from '../lib/adherence'
import { shiftDate, daysBetween } from '../lib/stats'
import { localToday } from '../lib/dates'

/** Advice about the next session is only worth asking for while this one is recent. */
var ASK_DAYS = 7

/**
 * What the coach said about one climb session, and asking for it (BTL-B182).
 * Nothing is sent until `ask` is called. It can be asked about the latest climb
 * session, for a week; an answer already given stays readable after that.
 *
 * @param {import('../lib/types').Session} session
 * @returns {{ ready: boolean, canAsk: boolean, persona: object, answer: object|null,
 *   loading: boolean, error: string|null, ask: () => void }}
 */
export default function useSessionCoach(session) {
  var { data } = useData()
  var { sessions } = useSessions()
  var { config, refuseKey } = useCoachKey()
  var personaKey = localStorage.getItem('il_ai_persona') || 'jonas'
  var persona    = getPersona(personaKey)
  var [answer,  setAnswer]  = useState(function () { return Storage.loadSessionAnswers()[session.id] || null })
  var [loading, setLoading] = useState(false)
  var [error,   setError]   = useState(null)

  var today  = localToday()
  var recent = daysBetween(session.date, today) <= ASK_DAYS
  var latest = !sessions.some(function (s) {
    return s.type === 'climb' && s.id !== session.id &&
      (s.date > session.date || (s.date === session.date && (s.createdAt || '') > (session.createdAt || '')))
  })

  function ask() {
    if (loading || !config.key) return
    if (navigator.onLine === false) {
      setError('No connection. You can ask from this session in History once you have signal.')
      return
    }
    setLoading(true)
    setError(null)
    var upcoming = []
    ;(Array.isArray(data.schedule) ? data.schedule : []).forEach(function (e) {
      dueDates(e, shiftDate(today, 1), shiftDate(today, 7)).forEach(function (d) { upcoming.push(d + ': ' + e.routineName) })
    })
    // The short context: what matters around the session is in the prompt itself.
    var context = buildContext(sessions, data.athleteProfile, data.goals, data.weightLog, {
      detail: 'summary', drinkLog: data.drinkLog, offPeriods: data.offPeriods, offPeriodDetails: data.offPeriodDetails,
    })
    var prompt = sessionPrompt(persona, config.provider, session, sessionRecap(session, sessions, data.goals),
      sessionBackground(session, sessions, data.goals, data.offPeriods), upcoming.sort())

    askCoach(config, persona, [{ role: 'user', content: prompt }], context, { kind: 'session' })
      .then(function (text) {
        var parsed = parseSessionAnswer(text)
        if (!parsed) { setError(persona.name + ' did not give a usable answer. Try again.'); return }
        var next = Object.assign({ persona: personaKey }, parsed)
        Storage.saveSessionAnswer(session.id, next, sessions.map(function (s) { return s.id }))
        setAnswer(next)
      })
      .catch(function (err) {
        refuseKey(err)
        setError(coachErrorMessage(err, persona.name))
      })
      .finally(function () { setLoading(false) })
  }

  return { ready: !!config.key, canAsk: recent && latest, persona: persona, answer: answer, loading: loading, error: error, ask: ask }
}
