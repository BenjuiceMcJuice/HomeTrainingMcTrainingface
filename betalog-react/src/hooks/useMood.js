import { useData } from '../App'
import Storage, { now } from '../lib/storage'
import { setMood, clearMood, editMood } from '../lib/mood'

/**
 * The mood log and its daily question (lib/mood.js, mood log spec).
 *
 * Writes go through `setLocalData`, not `setData`. `setData` marks the device as
 * holding changes the cloud never got, and mood is never sent, so the mark would
 * be false. It would also be harmful: the question is tapped while the app is
 * still pulling the cloud copy, and a marked device pushes its own older log over
 * it instead.
 *
 * @returns {{
 *   log: import('../lib/types').MoodEntry[],
 *   prompt: import('../lib/types').MoodPrompt,
 *   logMood: (date: string, score: number) => void,
 *   updateMood: (from: string, to: string, score: number) => void,
 *   removeMood: (date: string) => void,
 *   setAsking: (on: boolean) => void,
 *   skipDay: (date: string) => void,
 *   setRemindTime: (time: string|null) => void,
 * }}
 */
export default function useMood() {
  var { data, setLocalData } = useData()
  var log    = data.moodLog || []
  var prompt = data.moodPrompt || { on: false, skipped: null }

  function saveLog(next) {
    Storage.saveMoodLog(next)
    setLocalData(function (prev) { return Object.assign({}, prev, { moodLog: next }) })
  }

  function savePrompt(patch) {
    var next = Object.assign({}, prompt, patch)
    Storage.saveMoodPrompt(next)
    setLocalData(function (prev) { return Object.assign({}, prev, { moodPrompt: next }) })
  }

  return {
    log: log,
    prompt: prompt,
    logMood:    function (date, score) { saveLog(setMood(log, date, score, now())) },
    updateMood: function (from, to, score) { saveLog(editMood(log, from, to, score, now())) },
    removeMood: function (date) { saveLog(clearMood(log, date)) },
    setAsking:  function (on) { savePrompt({ on: on }) },
    skipDay:    function (date) { savePrompt({ skipped: date }) },
    setRemindTime: function (time) { savePrompt({ remindTime: time }) },
  }
}
