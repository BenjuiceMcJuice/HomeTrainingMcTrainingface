import { useData } from '../App'
import Storage, { uuid, now } from '../lib/storage'

/**
 * CRUD hook for off periods — ill, injured, away, deload (lib/offPeriods.js).
 *
 * @returns {{
 *   periods: import('../lib/types').OffPeriod[],
 *   addPeriod: (kind: string, start: string, end: string|null, note: string|null) => void,
 *   updatePeriod: (id: string, updates: object) => void,
 *   deletePeriod: (id: string) => void,
 * }}
 */
export default function useOffPeriods() {
  var { data, setData } = useData()

  function save(next) {
    Storage.saveOffPeriods(next)
    setData(function (prev) { return Object.assign({}, prev, { offPeriods: next }) })
  }

  function addPeriod(kind, start, end, note) {
    var period = {
      id:        uuid(),
      kind:      kind,
      start:     start,
      end:       end || null,
      note:      note ? String(note).trim() || null : null,
      createdAt: now(),
    }
    save([period].concat(data.offPeriods || []))
  }

  function updatePeriod(id, updates) {
    save((data.offPeriods || []).map(function (p) {
      return p.id === id ? Object.assign({}, p, updates) : p
    }))
  }

  function deletePeriod(id) {
    save((data.offPeriods || []).filter(function (p) { return p.id !== id }))
  }

  var periods = (data.offPeriods || []).slice().sort(function (a, b) {
    return a.start > b.start ? -1 : a.start < b.start ? 1 : 0
  })

  return { periods: periods, addPeriod: addPeriod, updatePeriod: updatePeriod, deletePeriod: deletePeriod }
}
