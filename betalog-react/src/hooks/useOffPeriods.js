import { useData } from '../App'
import Storage, { uuid, now } from '../lib/storage'
import { splitForm } from '../lib/offPeriods'

/**
 * CRUD hook for off periods — ill, injured, away, deload (lib/offPeriods.js).
 *
 * An Ill or Injured period's note, and what an illness was and how it hit, are
 * kept on this device in `offPeriodDetails`, never on the synced period
 * (illness detail spec).
 *
 * @returns {{
 *   periods: import('../lib/types').OffPeriod[],
 *   details: Object<string, import('../lib/types').OffPeriodDetail>,
 *   addPeriod: (form: object) => void,              what OffPeriodForm saves
 *   editPeriod: (id: string, form: object) => void,
 *   endPeriod: (id: string, date: string) => void,
 *   deletePeriod: (id: string) => void,
 * }}
 */
export default function useOffPeriods() {
  var { data, setData } = useData()
  var details = data.offPeriodDetails || {}

  function save(nextPeriods, nextDetails) {
    var patch = {}
    if (nextPeriods) { Storage.saveOffPeriods(nextPeriods); patch.offPeriods = nextPeriods }
    if (nextDetails) { Storage.saveOffPeriodDetails(nextDetails); patch.offPeriodDetails = nextDetails }
    setData(function (prev) { return Object.assign({}, prev, patch) })
  }

  function withDetail(id, detail) {
    var next = Object.assign({}, details)
    if (detail) next[id] = detail
    else delete next[id]
    return next
  }

  function change(id, updates, nextDetails) {
    save((data.offPeriods || []).map(function (p) {
      return p.id === id ? Object.assign({}, p, updates) : p
    }), nextDetails)
  }

  function addPeriod(form) {
    var split  = splitForm(form)
    var period = Object.assign({ id: uuid() }, split.period, { createdAt: now() })
    save([period].concat(data.offPeriods || []), withDetail(period.id, split.detail))
  }

  function editPeriod(id, form) {
    var split = splitForm(form)
    change(id, split.period, withDetail(id, split.detail))
  }

  function endPeriod(id, date) { change(id, { end: date }, null) }

  function deletePeriod(id) {
    var nextDetails = null
    if (details[id]) { nextDetails = Object.assign({}, details); delete nextDetails[id] }
    save((data.offPeriods || []).filter(function (p) { return p.id !== id }), nextDetails)
  }

  var periods = (data.offPeriods || []).slice().sort(function (a, b) {
    return a.start > b.start ? -1 : a.start < b.start ? 1 : 0
  })

  return {
    periods: periods, details: details,
    addPeriod: addPeriod, editPeriod: editPeriod, endPeriod: endPeriod, deletePeriod: deletePeriod,
  }
}
