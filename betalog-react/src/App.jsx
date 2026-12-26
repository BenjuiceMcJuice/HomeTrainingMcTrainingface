import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react'
import { Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom'
import Nav, { BottomTabs } from './components/layout/Nav'
import SettingsSheet from './components/layout/SettingsSheet'
import HelpSheet from './components/layout/HelpSheet'
import LoginScreen from './components/auth/LoginScreen'
import NamePrompt from './components/auth/NamePrompt'
import FriendsScreen from './components/friends/FriendsScreen'
import Dashboard from './pages/Dashboard'
import Log from './pages/Log'
import History from './pages/History'
import Plan from './pages/Plan'
import Coach from './pages/Coach'
import Admin from './pages/Admin'
import CompLayout from './pages/comp/CompLayout'
import CompsHome from './pages/comp/CompsHome'
import CompEditor from './pages/comp/CompEditor'
import CompDetails from './pages/comp/CompDetails'
import CompManage from './pages/comp/CompManage'
import CompScorecard from './pages/comp/CompScorecard'
import CompBoard from './pages/comp/CompBoard'
import Storage from './lib/storage'
import PushSync from './components/PushSync'
import MoodPrompt from './components/mood/MoodPrompt'
import { pageHeld } from './lib/layers'
import useViewportSettle from './hooks/useViewportSettle'
import { auth } from './lib/firebase'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { seedDefaultExercises } from './hooks/useExercises'
import { seedDefaultRoutines } from './lib/defaultRoutines'
import { barlow, scrollToTop } from './lib/utils'
import { coachConfig, checkCoachKey } from './lib/coach'

// ---------------------------------------------------------------------------
// Admin — replace with your Firebase UID (Authentication → Users in Firebase console)
// Future: replace with a Firestore centreAdmins lookup for tenant admin support
// ---------------------------------------------------------------------------

const ADMIN_UID = 'gWT9Fv74nDPkhATr8f6HWaF9VhH3'

// ---------------------------------------------------------------------------
// Data context
// ---------------------------------------------------------------------------

const DataContext = createContext(null)

/**
 * `setData` saves to the cloud as well; `setLocalData` does not, and is only for
 * what never leaves the device (mood).
 * @returns {{ data: import('./lib/types').BetaLogData, setData: Function, setLocalData: Function } | null}
 */
export function useData() {
  return useContext(DataContext)
}

// ---------------------------------------------------------------------------
// Scroll to top on route change
// ---------------------------------------------------------------------------

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => { scrollToTop() }, [pathname])
  return null
}

// ---------------------------------------------------------------------------
// Reminder taps while the app is already open — the service worker focuses the
// window and posts the link here, since client.navigate() fails on iOS (BTL-B64).
// Not followed during a hang: Log would change mode, or routine, and the timer
// would go with it (BTL-B194).
// ---------------------------------------------------------------------------

function NotificationRouter() {
  const navigate = useNavigate()
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    const onMessage = e => {
      const d = e.data
      if (pageHeld()) return
      if (d && d.type === 'betalog-open' && typeof d.url === 'string' && d.url.charAt(0) === '/') navigate(d.url)
    }
    navigator.serviceWorker.addEventListener('message', onMessage)
    return () => navigator.serviceWorker.removeEventListener('message', onMessage)
  }, [navigate])
  return null
}

// ---------------------------------------------------------------------------
// App
// ---------------------------------------------------------------------------

export default function App() {
  const [user,         setUser]         = useState(undefined) // undefined = loading, null = signed out
  const [data,         setData]         = useState(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [friendsOpen,  setFriendsOpen]  = useState(false)
  const [helpOpen,     setHelpOpen]     = useState(false)
  const [namePromptOpen, setNamePromptOpen] = useState(false)
  const [syncing,      setSyncing]      = useState(false)
  const [syncFailed,   setSyncFailed]   = useState(false)
  const syncTimerRef = useRef(null)
  const location = useLocation()
  // Everything under /comp renders in its own shell without the main tabs (spec §9).
  const onComp = location.pathname === '/comp' || location.pathname.indexOf('/comp/') === 0
  useViewportSettle()

  // Listen for auth state changes
  useEffect(() => {
    return onAuthStateChanged(auth, u => setUser(u || null))
  }, [])

  // The cloud copy replaces the exercise and routine lists wholesale, so the
  // built-ins seeded above are put back after it — otherwise a new built-in
  // never reaches a signed-in account (BTL-B159). Seeding only adds missing
  // ids and purges retired ones; nothing the athlete edited is touched.
  function mergeCloudAndSeed(cloudData) {
    Storage.mergeFromCloud(cloudData)
    seedDefaultExercises()
    seedDefaultRoutines()
  }

  // Load data once auth resolves
  useEffect(() => {
    if (user === undefined) return // still loading auth

    seedDefaultExercises()
    seedDefaultRoutines()
    const loaded = Storage.load()
    setData(loaded) // eslint-disable-line react-hooks/set-state-in-effect -- initialising from localStorage on auth resolve

    if (user) {
      setSyncing(true)
      Storage.pullFromFirestore(user.uid).then(cloudData => {
        if (cloudData) {
          const localProfile = loaded.athleteProfile || {}
          const cloudUpdated = cloudData.updatedAt || ''
          const localUpdated = localProfile.updatedAt || ''
          const localEmpty   = !loaded.sessions || loaded.sessions.length === 0

          if (Storage.hasUnsynced(user.uid)) {
            // This device has changes the cloud never got (BTL-B37): send
            // them rather than let the older cloud copy replace them.
            Storage.syncToFirestore(user.uid, loaded, () => setSyncFailed(true), { email: user.email, displayName: user.displayName })
          } else {
            if (localEmpty && cloudData.sessions && cloudData.sessions.length > 0) {
              mergeCloudAndSeed(cloudData)
              setData(Storage.load())
            } else if (cloudUpdated > localUpdated) {
              mergeCloudAndSeed(cloudData)
              setData(Storage.load())
            }
            // An Ill or Injured note still in the cloud copy has moved to this
            // device; one sync writes the periods without it (illness detail spec §4).
            if (Storage.cloudHasLocalNotes(cloudData)) Storage.syncToFirestore(user.uid)
          }
          // After the merge so it reads the full log: publish the current
          // profile shape once when this device last published an older one,
          // so friends see the pyramid without waiting for the next session.
          Storage.republishProfileIfStale(user.uid)
        } else {
          Storage.syncToFirestore(user.uid)
        }
      }).finally(() => setSyncing(false))
    }
  }, [user])

  // A saved coach key nobody has checked — one from before keys were checked
  // (BTL-B183), or saved without signal — is checked once here, and again when
  // the connection comes back. Until it passes, nothing AI shows. The state is
  // device-local, so this is the plain setData: nothing to sync.
  const coach = coachConfig(data)
  const uncheckedKey = user && !coach.keyState ? coach.savedKey : ''
  useEffect(() => {
    if (!uncheckedKey) return undefined
    let live = true
    const check = () => checkCoachKey(coach.provider, uncheckedKey, coach.model).then(v => {
      if (!live || v.state === 'unknown') return
      const coachKeyState = Storage.saveCoachKeyState(coach.provider, v.state)
      setData(prev => prev && Object.assign({}, prev, { coachKeyState }))
    })
    check()
    window.addEventListener('online', check)
    return () => { live = false; window.removeEventListener('online', check) }
  }, [uncheckedKey, coach.provider, coach.model])

  // Ask for a name on first login if not set. One question on its own sheet —
  // it used to open the whole Settings sheet, so the first thing a new account
  // saw was Beep timing and Restore built-in exercises (2026-10-11).
  const hasPromptedName = useRef(false)
  useEffect(() => {
    if (hasPromptedName.current) return
    if (user && data && (!data.athleteProfile || !data.athleteProfile.name)) {
      hasPromptedName.current = true
      setNamePromptOpen(true) // eslint-disable-line react-hooks/set-state-in-effect -- one-shot prompt, guarded by ref
    }
  }, [user, data])

  // Wrap setData to also sync to Firestore (debounced, passes data directly to avoid re-loading)
  const setDataAndSync = useCallback(updater => {
    if (user) Storage.markUnsynced(user.uid)
    setData(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater
      if (user) {
        clearTimeout(syncTimerRef.current)
        syncTimerRef.current = setTimeout(() => {
          Storage.syncToFirestore(
            user.uid, next,
            () => setSyncFailed(true),
            { email: user.email, displayName: user.displayName }
          )
        }, 300)
      }
      return next
    })
  }, [user])

  const handleSignOut = () => { signOut(auth); setSettingsOpen(false) }

  // Auth loading
  if (user === undefined) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <p className="text-sm text-[#6b7189]" style={barlow}>Loading…</p>
      </div>
    )
  }

  if (!user) return <LoginScreen />
  if (!data)  return null

  const isAdmin = user.uid === ADMIN_UID

  return (
    <DataContext.Provider value={{ data, setData: setDataAndSync, setLocalData: setData }}>
      {/* The app shell: exactly one viewport tall, a column of header, <main>,
          bottom tabs. Only <main> scrolls, so the document never does and the
          tab bars are ordinary rows rather than fixed layers over a moving page
          — the cure for the tabs floating mid-screen on iOS (BTL-B127, after
          B44 and B101 each patched one trigger). Sheets and overlays are
          `fixed inset-0` on top of all of it and are unaffected. */}
      <div className="app-shell flex flex-col bg-[#eceef3] font-sans text-[#1a1d2e]">
        <ScrollToTop />
        <NotificationRouter />
        <PushSync />
        <MoodPrompt />
        {!onComp && (
          <Nav
            onSettingsClick={() => setSettingsOpen(true)}
            onFriendsClick={() => setFriendsOpen(true)}
            onHelpClick={() => setHelpOpen(true)}
          />
        )}
        {syncing && (
          <div className="fixed top-12 left-1/2 -translate-x-1/2 z-[90] px-3 py-1 rounded-full bg-[#1a1d2e] text-white text-[12px] font-semibold shadow-lg" style={barlow}>
            Syncing…
          </div>
        )}
        {syncFailed && !syncing && (
          <div
            className="fixed top-12 left-1/2 -translate-x-1/2 z-[90] px-3 py-1 rounded-full bg-[#e11d48] text-white text-[12px] font-semibold shadow-lg cursor-pointer"
            style={barlow}
            onClick={() => setSyncFailed(false)}
          >
            Sync failed — tap to dismiss
          </div>
        )}
        <main id="app-scroll" className="flex-1 min-h-0 overflow-y-auto">
          <Routes>
            <Route path="/"        element={<Dashboard />} />
            <Route path="/log"     element={<Log />} />
            <Route path="/history" element={<History user={user} />} />
            <Route path="/plan"    element={<Plan />} />
            <Route path="/coach"   element={<Coach />} />
            <Route path="/admin"   element={isAdmin ? <Admin user={user} /> : <Navigate to="/" replace />} />
            {/* Competitions — their own shell under /comp (spec §9); the main Nav is hidden here */}
            <Route path="/comp" element={<CompLayout />}>
              <Route index               element={<CompsHome user={user} />} />
              <Route path="new"          element={<CompEditor mode="draft" user={user} />} />
              <Route path=":code"        element={<CompDetails user={user} />} />
              <Route path=":code/card"   element={<CompScorecard user={user} />} />
              <Route path=":code/board"  element={<CompBoard user={user} />} />
              <Route path=":code/manage" element={<CompManage user={user} />} />
              <Route path=":code/edit"   element={<CompEditor mode="edit" user={user} />} />
            </Route>
          </Routes>
        </main>
        {!onComp && <BottomTabs />}
        <FriendsScreen
          open={friendsOpen}
          onClose={() => setFriendsOpen(false)}
          userId={user.uid}
          data={data}
        />
        <HelpSheet
          open={helpOpen}
          onClose={() => setHelpOpen(false)}
        />
        <NamePrompt
          open={namePromptOpen}
          onDone={() => setNamePromptOpen(false)}
        />
        <SettingsSheet
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          data={data}
          setData={setDataAndSync}
          user={user}
          onSignOut={handleSignOut}
          isAdmin={isAdmin}
        />
      </div>
    </DataContext.Provider>
  )
}
