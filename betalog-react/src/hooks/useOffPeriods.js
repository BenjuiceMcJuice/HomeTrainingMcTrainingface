import { useData } from '../App'
import Storage, { uuid, now } from '../lib/storage'
import { cleanDetail, isLocalKind } from '../lib/offPeriods'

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
 *   addPeriod: (kind: string, start: string, end: string|null, note: string|null, detail?: object|null) => void,
 *   updatePeriod: (id: string, updates: object) => void,
 *   setDetail: (id: string, detail: object|null) => void,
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

  function withDetail(id, kind, detail) {
    var next = Object.assign({}, details)
    var clean = cleanDetail(detail, kind)
    if (clean) next[id] = clean
    else delete next[id]
    return next
  }

  function addPeriod(kind, start, end, note, detail) {
    var local = isLocalKind(kind)
    var cleanNote = note ? String(note).trim() || null : null
    var period = {
      id:        uuid(),
      kind:      kind,
      start:     start,
      end:       end || null,
      note:      local ? null : cleanNote,
      createdAt: now(),
    }
    var nextDetails = local ? withDetail(period.id, kind, Object.assign({}, detail, { note: cleanNote })) : null
    save([period].concat(data.offPeriods || []), nextDetails)
  }

  function updatePeriod(id, updates) {
    save((data.offPeriods || []).map(function (p) {
      return p.id === id ? Object.assign({}, p, updates) : p
    }), null)
  }

  function setDetail(id, detail) {
    var p = (data.offPeriods || []).filter(function (x) { return x.id === id })[0]
    if (!p || !isLocalKind(p.kind)) return
    save(null, withDetail(id, p.kind, detail))
  }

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
    addPeriod: addPeriod, updatePeriod: updatePeriod, setDetail: setDetail, deletePeriod: deletePeriod,
  }
}
