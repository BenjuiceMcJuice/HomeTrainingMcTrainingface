import { useData } from '../App'
import Storage from '../lib/storage'
import { coachConfig } from '../lib/coach'

/**
 * The coach this device can use right now. `config.key` is empty unless the
 * provider has accepted the key, so a screen shows AI on `config.key` alone.
 *
 * `refuseKey(err)` takes a failed coach call: if the provider refused the key,
 * it is marked bad — everything AI disappears, Settings says why — and it
 * returns true. Any other failure (no signal, a rate limit) changes nothing.
 *
 * @returns {{ config: ReturnType<typeof coachConfig>, refuseKey: (err: any) => boolean }}
 */
export default function useCoachKey() {
  var { data, setData } = useData()

  function refuseKey(err) {
    if (!err || !err.badKey) return false
    var coachKeyState = Storage.saveCoachKeyState(err.badKey, 'bad')
    setData(function (prev) { return Object.assign({}, prev, { coachKeyState: coachKeyState }) })
    return true
  }

  return { config: coachConfig(data), refuseKey: refuseKey }
}
