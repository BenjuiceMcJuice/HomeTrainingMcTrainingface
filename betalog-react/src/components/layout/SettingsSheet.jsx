import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { X, LogOut } from 'lucide-react'
import NumericStepper from '../ui/NumericStepper'
import DeleteAccountSheet from './DeleteAccountSheet'
import VenuesSheet from './VenuesSheet'
import useVenues from '../../hooks/useVenues'
import { ChevronRight } from 'lucide-react'
import ConfirmDialog from '../ui/ConfirmDialog'
import Storage from '../../lib/storage'
import DEFAULT_EXERCISES from '../../lib/defaultExercises'
import { DEFAULT_ROUTINES } from '../../lib/defaultRoutines'
import { barlow } from '../../lib/utils'
import { buildLines, runningCacheName } from '../../lib/buildInfo'
import { climbsToCsv, csvFilename } from '../../lib/climbCsv'
import { CLAUDE_MODELS, CLAUDE_DEFAULT_MODEL, CLAUDE_KEY_PREFIX, GROQ_MODEL, checkCoachKey, providerName, isClaudeModel } from '../../lib/coach'
import Layer from '../ui/Layer'
import { localToday } from '../../lib/dates'
import { mergeMoods } from '../../lib/mood'

const labelCls = 'text-[12px] font-bold text-[#3d4258] uppercase tracking-wide mb-1'
const inputCls = 'w-full px-2.5 py-1.5 rounded-lg border border-[#e5e7ef] text-sm text-[#1a1d2e] bg-white placeholder:text-[#bbbcc8] focus:outline-none focus:border-[#4f7ef8] transition-colors'

function GroqKeyInput({ apiKey, setApiKey, onChecked }) {
  const [testing,    setTesting]    = useState(false)
  const [testResult, setTestResult] = useState(null) // 'ok' | 'fail' | null

  const testKey = () => {
    if (!apiKey || testing) return
    setTesting(true)
    setTestResult(null)
    checkCoachKey('groq', apiKey, GROQ_MODEL)
      .then(v => { setTestResult(v.message || 'ok'); onChecked('groq', apiKey, v.state) })
      .finally(() => setTesting(false))
  }

  return (
    <div>
      <p className={labelCls} style={barlow}>Groq API Key</p>
      <div className="flex gap-1.5">
        <input
          className={inputCls + ' flex-1 text-xs'}
          type="password"
          value={apiKey}
          onChange={e => { setApiKey(e.target.value.trim()); setTestResult(null) }}
          placeholder="gsk_..."
        />
        {apiKey && (
          <button
            onClick={testKey}
            disabled={testing}
            className="px-2 py-1 rounded-lg text-[12px] font-bold border transition-colors shrink-0"
            style={
              testResult === 'ok'   ? { background: '#edfaf2', borderColor: '#2a9d5c', color: '#2a9d5c', ...barlow }
              : testResult === 'fail' ? { background: '#fef2f2', borderColor: '#ef4444', color: '#ef4444', ...barlow }
              : { background: '#fff', borderColor: '#e5e7ef', color: '#6b7189', ...barlow }
            }
          >
            {testing ? '...' : testResult === 'ok' ? 'Valid' : testResult && testResult !== 'fail' ? 'Error' : testResult === 'fail' ? 'Failed' : 'Test'}
          </button>
        )}
        {apiKey && (
          <button
            onClick={() => { setApiKey(''); setTestResult(null) }}
            className="px-2 py-1 rounded-lg text-[12px] font-bold text-[#ef4444] border border-[#fee2e2] hover:bg-[#fff5f5] transition-colors shrink-0"
            style={barlow}
          >
            Clear
          </button>
        )}
      </div>
      {!apiKey && (
        <p className="text-[11px] text-[#7a8299] mt-1 leading-relaxed">
          Get a free key at{' '}
          <a href="https://console.groq.com/keys" target="_blank" rel="noopener noreferrer" className="underline text-[#4f7ef8]">console.groq.com/keys</a>
        </p>
      )}
      {apiKey && apiKey.indexOf('gsk_') !== 0 && (
        <p className="text-[11px] text-[#ef4444] mt-0.5" style={barlow}>Key should start with gsk_</p>
      )}
      {testResult && testResult !== 'ok' && testResult !== 'fail' && (
        <p className="text-[11px] text-[#ef4444] mt-0.5 leading-relaxed">{testResult}</p>
      )}
    </div>
  )
}

// The paid option: the reader's own Anthropic key, billed to their account.
function ClaudeKeyInput({ apiKey, setApiKey, model, setModel, onChecked }) {
  const [testing,    setTesting]    = useState(false)
  const [testResult, setTestResult] = useState(null) // 'ok' | error text | null

  const testKey = () => {
    if (!apiKey || testing) return
    setTesting(true)
    setTestResult(null)
    checkCoachKey('claude', apiKey, model)
      .then(v => { setTestResult(v.message || 'ok'); onChecked('claude', apiKey, v.state) })
      .finally(() => setTesting(false))
  }

  const goodPrefix = apiKey.indexOf(CLAUDE_KEY_PREFIX) === 0

  return (
    <div className="flex flex-col gap-2">
      <div>
        <p className={labelCls} style={barlow}>Claude model</p>
        <div className="flex gap-1.5">
          {CLAUDE_MODELS.map(m => {
            const on = model === m.id
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => { setModel(m.id); setTestResult(null) }}
                className="flex-1 px-2 py-1.5 rounded-lg border text-left transition-colors"
                style={on ? { borderColor: '#c0622a', background: '#c0622a10' } : { borderColor: '#e5e7ef', background: '#fff' }}
              >
                <span className="block text-[12px] font-bold text-[#1a1d2e]" style={barlow}>{m.label}</span>
                <span className="block text-[10px] text-[#6b7189] leading-tight">{m.desc}</span>
              </button>
            )
          })}
        </div>
      </div>
      <div>
        <p className={labelCls} style={barlow}>Claude API Key</p>
        <div className="flex gap-1.5">
          <input
            className={inputCls + ' flex-1 text-xs'}
            type="password"
            value={apiKey}
            onChange={e => { setApiKey(e.target.value.trim()); setTestResult(null) }}
            placeholder="sk-ant-..."
          />
          {apiKey && (
            <button
              onClick={testKey}
              disabled={testing}
              className="px-2 py-1 rounded-lg text-[12px] font-bold border transition-colors shrink-0"
              style={
                testResult === 'ok' ? { background: '#edfaf2', borderColor: '#2a9d5c', color: '#2a9d5c', ...barlow }
                : testResult ? { background: '#fef2f2', borderColor: '#ef4444', color: '#ef4444', ...barlow }
                : { background: '#fff', borderColor: '#e5e7ef', color: '#6b7189', ...barlow }
              }
            >
              {testing ? '...' : testResult === 'ok' ? 'Valid' : testResult ? 'Error' : 'Test'}
            </button>
          )}
          {apiKey && (
            <button
              onClick={() => { setApiKey(''); setTestResult(null) }}
              className="px-2 py-1 rounded-lg text-[12px] font-bold text-[#ef4444] border border-[#fee2e2] hover:bg-[#fff5f5] transition-colors shrink-0"
              style={barlow}
            >
              Clear
            </button>
          )}
        </div>
        {!apiKey && (
          <p className="text-[11px] text-[#7a8299] mt-1 leading-relaxed">
            Paid, billed to your own Anthropic account. Create a key at{' '}
            <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noopener noreferrer" className="underline text-[#4f7ef8]">platform.claude.com</a>
          </p>
        )}
        {apiKey && !goodPrefix && (
          <p className="text-[11px] text-[#ef4444] mt-0.5" style={barlow}>Key should start with {CLAUDE_KEY_PREFIX}</p>
        )}
        {testResult && testResult !== 'ok' && (
          <p className="text-[11px] text-[#ef4444] mt-0.5 leading-relaxed">{testResult}</p>
        )}
      </div>
    </div>
  )
}

export default function SettingsSheet({ open, onClose, data, setData, user, onSignOut, isAdmin }) {
  // Which build is this? Read from the running service worker, not from source
  // -- a device serving a stale bundle has the stale worker too (BTL-B14).
  var [cacheName, setCacheName] = useState(null)
  useEffect(function () {
    var alive = true
    runningCacheName().then(function (n) { if (alive) setCacheName(n) })
    return function () { alive = false }
  }, [])
  const [name,      setName]      = useState('')
  const [heightCm,  setHeightCm]  = useState(170)
  const [aiEnabled, setAiEnabled] = useState(false)
  const [apiKey,    setApiKey]    = useState('')
  const [provider,  setProvider]  = useState('groq')
  const [claudeKey, setClaudeKey] = useState('')
  const [claudeModel, setClaudeModel] = useState(CLAUDE_DEFAULT_MODEL)
  const [saved,     setSaved]     = useState(false)
  const [checking,  setChecking]  = useState(false)
  const [orig,      setOrig]      = useState({ name: '', heightCm: 170, aiEnabled: false, apiKey: '', provider: 'groq', claudeKey: '', claudeModel: CLAUDE_DEFAULT_MODEL })

  const [nameError,   setNameError]   = useState(false)
  const [confirmEx,   setConfirmEx]   = useState(false)
  const [confirmHang, setConfirmHang] = useState(false)
  const [deleteOpen,  setDeleteOpen]  = useState(false)
  const [venuesOpen,  setVenuesOpen]  = useState(false)
  var venueCount = useVenues().rows.filter(function (r) { return r.status !== 'none' }).length

  useEffect(() => {
    if (!open || !data) return
    const p  = data.athleteProfile || {}
    const n  = p.name || ''
    const h  = p.heightCm != null ? p.heightCm : 170
    const k  = data.groqKey || ''
    const ck = data.claudeKey || ''
    const pv = data.coachProvider === 'claude' ? 'claude' : 'groq'
    const cm = isClaudeModel(data.claudeModel) ? data.claudeModel : CLAUDE_DEFAULT_MODEL
    const ai = !!(k || ck)
    setName(n); setHeightCm(h); setAiEnabled(ai); setApiKey(k) // eslint-disable-line react-hooks/set-state-in-effect -- syncing form fields from props when sheet opens
    setProvider(pv); setClaudeKey(ck); setClaudeModel(cm)
    setOrig({ name: n, heightCm: h, aiEnabled: ai, apiKey: k, provider: pv, claudeKey: ck, claudeModel: cm })
    setSaved(false); setNameError(false); setConfirmEx(false); setConfirmHang(false)
  }, [open, data])

  const hasChanges = name !== orig.name || heightCm !== orig.heightCm ||
    aiEnabled !== orig.aiEnabled || apiKey !== orig.apiKey ||
    provider !== orig.provider || claudeKey !== orig.claudeKey || claudeModel !== orig.claudeModel

  const handleSave = () => {
    if (!name.trim()) { setNameError(true); return }
    setNameError(false)
    const effectiveKey = aiEnabled && apiKey && apiKey.indexOf('gsk_') === 0 ? apiKey : ''
    const effectiveClaude = aiEnabled && claudeKey && claudeKey.indexOf(CLAUDE_KEY_PREFIX) === 0 ? claudeKey : ''
    // A key keeps its verdict only while it is the same key (BTL-B183).
    const was = data.coachKeyState || {}
    const coachKeyState = {
      groq:   effectiveKey    && effectiveKey    === data.groqKey   ? was.groq   || '' : '',
      claude: effectiveClaude && effectiveClaude === data.claudeKey ? was.claude || '' : '',
    }
    const key = provider === 'claude' ? effectiveClaude : effectiveKey
    if (key && coachKeyState[provider] !== 'ok') {
      setChecking(true)
      checkCoachKey(provider, key, provider === 'claude' ? claudeModel : GROQ_MODEL).then(v => {
        coachKeyState[provider] = v.state === 'unknown' ? '' : v.state
        setChecking(false)
        // Everything is saved either way; the sheet stays open on a key that
        // did not pass, with the reason under it.
        persist(effectiveKey, effectiveClaude, coachKeyState, v.state === 'ok')
      })
      return
    }
    persist(effectiveKey, effectiveClaude, coachKeyState, true)
  }

  const persist = (effectiveKey, effectiveClaude, coachKeyState, close) => {
    const ai = { groqKey: effectiveKey, claudeKey: effectiveClaude, coachProvider: provider, claudeModel: claudeModel, coachKeyState }
    const profile = Object.assign({}, data.athleteProfile || {}, {
      name, heightCm: heightCm || null, updatedAt: new Date().toISOString(),
    })
    Storage.saveAthleteProfile(profile)
    Storage.saveCoachAI(ai)
    setData(prev => Object.assign({}, prev, { athleteProfile: profile }, ai))
    setApiKey(effectiveKey)
    setClaudeKey(effectiveClaude)
    setOrig({ name, heightCm, aiEnabled, apiKey: effectiveKey, provider, claudeKey: effectiveClaude, claudeModel })
    if (!close) return
    setSaved(true)
    setTimeout(() => { setSaved(false); onClose() }, 800)
  }

  // *Test* on the key already saved settles it, the same as Save does.
  const onKeyChecked = (which, key, state) => {
    // Not over unsaved edits: new data refills the form. Save checks it anyway.
    if (hasChanges || state === 'unknown' || key !== (which === 'claude' ? data.claudeKey : data.groqKey)) return
    const coachKeyState = Storage.saveCoachKeyState(which, state)
    setData(prev => Object.assign({}, prev, { coachKeyState }))
  }

  // Why the coach is not showing, under a saved key that has not passed.
  const shownKey   = provider === 'claude' ? claudeKey : apiKey
  const savedKey   = data ? (provider === 'claude' ? data.claudeKey : data.groqKey) : ''
  const keyState   = (data && data.coachKeyState && data.coachKeyState[provider]) || ''
  const keyProblem = !aiEnabled || checking || !shownKey || shownKey !== savedKey || keyState === 'ok' ? null
    : keyState === 'bad'
      ? providerName(provider) + ' did not accept this key, so the coach stays hidden. Paste a new one and save.'
      : 'This key could not be checked just now, so the coach stays hidden. It is checked again when you have signal.'

  const handleRestoreExercises = () => {
    if (!confirmEx) { setConfirmEx(true); return }
    const existing    = data.exercises || []
    const byId        = {}
    existing.forEach(e => { byId[e.id] = e })
    const restoredIds = {}
    DEFAULT_EXERCISES.forEach(d => { restoredIds[d.id] = true })
    const restored    = DEFAULT_EXERCISES.map(d => Object.assign({}, d, { isFavourite: byId[d.id] ? byId[d.id].isFavourite : false }))
    const userCreated = existing.filter(e => !restoredIds[e.id])
    Storage.saveExercises(restored.concat(userCreated))
    setData(prev => Object.assign({}, prev, { exercises: restored.concat(userCreated) }))
    setConfirmEx(false)
  }

  const handleRestoreRoutines = () => {
    if (!confirmHang) { setConfirmHang(true); return }
    const existing    = data.routines || []
    const defaultIds  = {}
    DEFAULT_ROUTINES.forEach(r => { defaultIds[r.id] = true })
    const userCreated = existing.filter(r => !defaultIds[r.id])
    Storage.saveRoutines(DEFAULT_ROUTINES.concat(userCreated))
    setData(prev => Object.assign({}, prev, { routines: DEFAULT_ROUTINES.concat(userCreated) }))
    setConfirmHang(false)
  }

  // Import JSON asks and reports in the app's own dialogs, not the browser's.
  const [pendingImport, setPendingImport] = useState(null)
  const [importNotice, setImportNotice] = useState(null)   // { title, message, done }

  const runImport = (imported) => {
    setPendingImport(null)
    try {
      if (imported.sessions)       Storage.saveSessions(imported.sessions)
      if (imported.exercises)      Storage.saveExercises(imported.exercises)
      if (imported.routines)       Storage.saveRoutines(imported.routines)
      if (imported.schedule)       Storage.saveSchedule(imported.schedule)
      if (imported.weightLog)      Storage.saveWeightLog(imported.weightLog)
      if (imported.athleteProfile) Storage.saveAthleteProfile(imported.athleteProfile)
      // Mood has no other backup than this file, so it comes back; days the phone
      // already holds are kept (mood log spec).
      Storage.saveMoodLog(mergeMoods(Storage.load().moodLog, imported.moodLog))
      setData(Storage.load())
      setImportNotice({ title: 'Data imported', message: 'Your log now matches the file.', done: true })
    } catch (err) {
      setImportNotice({ title: 'Import failed', message: err.message })
    }
  }

  const exportJson = () => {
    const dump = Storage.load()
    // Device secrets stay on the device: the AI keys, the calendar feed (its
    // token is the URL, a bearer secret) and the push subscription. Import never
    // read them, so the round trip loses nothing (review of 2026-10-11).
    delete dump.groqKey
    delete dump.claudeKey
    delete dump.coachKeyState
    delete dump.calendarFeed
    delete dump.pushSub
    delete dump.moodPrompt
    const blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href = url; a.download = 'betalog-export-' + localToday() + '.json'
    a.click(); URL.revokeObjectURL(url)
  }

  if (!open) return null

  return (
    <Layer>
    <div className="fixed inset-0 z-[80] flex flex-col justify-end">
      <ConfirmDialog
        open={!!pendingImport}
        title="Replace all your data?"
        message="Importing replaces your sessions, exercises, routines, schedule, weight log and profile with the file's. Your goals, drinks and sealed weeks stay, and any moods in it fill the days this phone has none for."
        confirmLabel="Replace"
        danger
        onConfirm={() => runImport(pendingImport)}
        onCancel={() => setPendingImport(null)}
      />
      <ConfirmDialog
        open={!!importNotice}
        notice
        title={importNotice ? importNotice.title : ''}
        message={importNotice ? importNotice.message : ''}
        onConfirm={() => { const done = importNotice && importNotice.done; setImportNotice(null); if (done) onClose() }}
      />
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-white rounded-t-2xl px-4 pt-4 pb-6 max-h-[85vh] overflow-y-auto overscroll-contain">
        <div className="flex items-center justify-between mb-4">
          <p className="font-black text-[#1a1d2e]" style={{ ...barlow, fontSize: '20px' }}>Settings</p>
          <button onClick={onClose} className="p-2 rounded-xl text-[#6b7189] hover:bg-[#f4f5f9] transition-colors">
            <X size={20} />
          </button>
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex gap-2">
            <div className="flex-1 min-w-0">
              <p className={labelCls} style={barlow}>Name</p>
              <input
                className="w-full px-2 py-1 rounded-lg border text-xs text-[#1a1d2e] bg-white placeholder:text-[#bbbcc8] focus:outline-none transition-colors"
                style={{ borderColor: nameError ? '#ef4444' : '#e5e7ef' }}
                value={name}
                onChange={e => { setName(e.target.value); if (nameError) setNameError(false) }}
                placeholder="Your name"
              />
              {nameError && <p className="text-[11px] text-[#ef4444] mt-0.5" style={barlow}>Name is required</p>}
            </div>
            <div className="w-28 shrink-0">
              <p className={labelCls} style={barlow}>Height (cm)</p>
              <NumericStepper value={heightCm} min={120} max={220} step={1} onChange={setHeightCm} />
            </div>
          </div>

          <label className="flex items-center gap-2 cursor-pointer py-1">
            <input
              type="checkbox"
              checked={aiEnabled}
              onChange={e => { setAiEnabled(e.target.checked); if (!e.target.checked) { setApiKey(''); setClaudeKey('') } }}
              className="w-4 h-4 rounded accent-[#c0622a]"
            />
            <span className="text-xs text-[#1a1d2e] font-semibold" style={barlow}>AI Coach</span>
          </label>

          {aiEnabled && (
            <div>
              <p className={labelCls} style={barlow}>Coach AI</p>
              <div className="flex gap-1.5">
                {[{ id: 'groq', label: 'Groq', desc: 'Free' }, { id: 'claude', label: 'Claude', desc: 'Paid, your own key' }].map(o => {
                  const on = provider === o.id
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => setProvider(o.id)}
                      className="flex-1 px-2 py-1.5 rounded-lg border text-left transition-colors"
                      style={on ? { borderColor: '#c0622a', background: '#c0622a10' } : { borderColor: '#e5e7ef', background: '#fff' }}
                    >
                      <span className="block text-[12px] font-bold text-[#1a1d2e]" style={barlow}>{o.label}</span>
                      <span className="block text-[10px] text-[#6b7189] leading-tight">{o.desc}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {aiEnabled && provider === 'groq' && <GroqKeyInput apiKey={apiKey} setApiKey={setApiKey} onChecked={onKeyChecked} />}
          {aiEnabled && provider === 'claude' && (
            <ClaudeKeyInput apiKey={claudeKey} setApiKey={setClaudeKey} model={claudeModel} setModel={setClaudeModel} onChecked={onKeyChecked} />
          )}
          {keyProblem && <p className="text-[12px] text-[#dc2626] leading-snug">{keyProblem}</p>}

          {/* Settings › Locations — the tidy-up list (betalog_venue_manager_spec.md) */}
          <button
            type="button"
            onClick={() => setVenuesOpen(true)}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-[#e5e7ef] bg-[#f8f9fc] text-left"
          >
            <span>
              <span className="block text-xs font-bold text-[#1a1d2e]" style={barlow}>Locations · {venueCount}</span>
              <span className="block text-[12px] text-[#6b7189]">Everywhere in your log — say which wall a name is, or rename it</span>
            </span>
            <ChevronRight size={16} className="text-[#7a8299]" />
          </button>

          <button
            onClick={handleSave}
            disabled={checking || (!hasChanges && !saved)}
            className="w-full py-2.5 rounded-xl text-white font-bold text-sm transition-colors disabled:bg-[#f1f2f6]! disabled:text-[#9aa0b4]!"
            style={{ background: saved ? '#2a9d5c' : hasChanges ? '#4f7ef8' : '#bbbcc8', cursor: hasChanges || saved ? 'pointer' : 'default', ...barlow }}
          >
            {checking ? 'Checking your key…' : saved ? 'Saved' : 'Save'}
          </button>

          <div className="border-t border-[#e5e7ef] pt-3 mt-1">
            <p className={labelCls} style={barlow}>Data</p>
            <div className="flex gap-2">
              <button
                onClick={exportJson}
                className="flex-1 py-2 rounded-lg text-xs font-semibold border border-[#e5e7ef] text-[#6b7189] hover:bg-[#f8f9fc] transition-colors"
                style={barlow}
              >
                Export JSON
              </button>
              <button
                onClick={() => {
                  // One row per climb, for a spreadsheet. Not a backup -- the
                  // JSON above is that, and nothing imports this back.
                  const csv  = climbsToCsv((Storage.load().sessions) || [])
                  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
                  const url  = URL.createObjectURL(blob)
                  const a    = document.createElement('a')
                  a.href = url; a.download = csvFilename()
                  a.click(); URL.revokeObjectURL(url)
                }}
                className="flex-1 py-2 rounded-lg text-xs font-semibold border border-[#e5e7ef] text-[#6b7189] hover:bg-[#f8f9fc] transition-colors"
                style={barlow}
              >
                Climbs CSV
              </button>
              <label
                className="flex-1 py-2 rounded-lg text-xs font-semibold border border-[#e5e7ef] text-[#6b7189] hover:bg-[#f8f9fc] transition-colors text-center cursor-pointer"
                style={barlow}
              >
                Import JSON
                <input
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={e => {
                    const file = e.target.files && e.target.files[0]
                    if (!file) return
                    const reader = new FileReader()
                    reader.onload = () => {
                      try {
                        const imported = JSON.parse(reader.result)
                        if (!imported.sessions || !imported.exercises) {
                          setImportNotice({ title: 'Not a BetaLog export', message: 'That file is not one BetaLog exported. Use Export JSON to make one.' })
                          return
                        }
                        setPendingImport(imported)
                      } catch (err) {
                        setImportNotice({ title: 'Import failed', message: err.message })
                      }
                    }
                    reader.readAsText(file)
                    e.target.value = ''
                  }}
                />
              </label>
            </div>
          </div>

          <div className="border-t border-[#e5e7ef] pt-3 mt-1">
            <p className={labelCls} style={barlow}>Restore defaults</p>
            <div className="flex flex-col gap-2">
              <button
                onClick={handleRestoreExercises}
                className="w-full py-2 rounded-lg text-xs font-semibold border transition-colors"
                style={confirmEx
                  ? { background: '#ef4444', borderColor: '#ef4444', color: '#fff', ...barlow }
                  : { background: '#fff', borderColor: '#e5e7ef', color: '#6b7189', ...barlow }}
              >
                {confirmEx ? 'Tap again to confirm' : 'Restore built-in exercises'}
              </button>
              <button
                onClick={handleRestoreRoutines}
                className="w-full py-2 rounded-lg text-xs font-semibold border transition-colors"
                style={confirmHang
                  ? { background: '#ef4444', borderColor: '#ef4444', color: '#fff', ...barlow }
                  : { background: '#fff', borderColor: '#e5e7ef', color: '#6b7189', ...barlow }}
              >
                {confirmHang ? 'Tap again to confirm' : 'Restore built-in routines'}
              </button>
            </div>
          </div>

          <div className="border-t border-[#e5e7ef] pt-3 mt-1">
            <p className={labelCls} style={barlow}>Feedback</p>
            <button
              onClick={() => window.BenjuiceyFeedback && window.BenjuiceyFeedback.open()}
              className="block w-full py-2 rounded-lg text-xs font-semibold border border-[#e5e7ef] text-[#6b7189] hover:bg-[#f8f9fc] transition-colors text-center"
              style={barlow}
            >
              Send feedback
            </button>
          </div>

          {user && (
            <div className="border-t border-[#e5e7ef] pt-3 mt-1">
              <p className={labelCls} style={barlow}>Account</p>
              <div className="flex items-center gap-3 mb-2">
                {user.photoURL && <img src={user.photoURL} alt="" className="w-8 h-8 rounded-full shrink-0" />}
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-[#1a1d2e] truncate">{user.displayName || 'User'}</p>
                  <p className="text-[12px] text-[#6b7189] truncate">{user.email}</p>
                </div>
              </div>
              <button
                onClick={onSignOut}
                className="w-full py-2 rounded-lg text-xs font-semibold border border-[#e5e7ef] text-[#6b7189] hover:bg-[#f8f9fc] transition-colors flex items-center justify-center gap-1.5"
                style={barlow}
              >
                <LogOut size={12} />
                Sign out
              </button>
              <button
                onClick={() => setDeleteOpen(true)}
                className="w-full mt-2 py-2 rounded-lg text-xs font-semibold border border-[#fee2e2] text-[#dc2626] hover:bg-[#fff5f5] transition-colors"
                style={barlow}
              >
                Delete account…
              </button>
              <a
                href="/privacy.html"
                target="_blank"
                rel="noopener noreferrer"
                className="block w-full mt-2 py-2 rounded-lg text-xs font-semibold border border-[#e5e7ef] text-[#6b7189] hover:bg-[#f8f9fc] transition-colors text-center"
                style={barlow}
              >
                Privacy &amp; your data ↗
              </a>
            </div>
          )}

          {/* Which build this device is actually running. Last in the sheet:
              nobody looks for it until something is wrong, and then it is the
              first thing worth quoting. */}
          <div className="border-t border-[#e5e7ef] pt-3 mt-1">
            <div className="flex flex-wrap gap-x-3 gap-y-0.5">
              {buildLines(cacheName).map(function (l) {
                return (
                  <span key={l.label} className="text-[11px] text-[#7a8299]" style={barlow}>
                    {l.label}{' '}
                    <span className="font-bold text-[#6b7189]">{l.value}</span>
                  </span>
                )
              })}
            </div>
          </div>

          {isAdmin && (
            <div className="border-t border-[#e5e7ef] pt-3 mt-1">
              <Link
                to="/admin"
                onClick={onClose}
                className="block w-full py-2 rounded-lg text-xs font-semibold border border-[#e5e7ef] text-[#6b7189] hover:bg-[#f8f9fc] transition-colors text-center"
                style={barlow}
              >
                Admin panel
              </Link>
            </div>
          )}
        </div>
      </div>
      <VenuesSheet open={venuesOpen} onClose={() => setVenuesOpen(false)} />
      <DeleteAccountSheet
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        user={user}
        data={data}
        onExport={exportJson}
      />
    </div>
    </Layer>
  )
}
