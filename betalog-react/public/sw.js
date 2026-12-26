// Bump this on ANY change to this file. The worker precaches the app shell and
// only purges old caches when the name changes, so without a bump an existing
// install keeps the old worker and never receives what was added below.
// v2 -> v3: push and notificationclick handlers (schedule reminders, Route B).
// v3 -> v4: notificationclick no longer uses client.navigate(). Bumped rather
// than edited in place so installed apps drop the v3 asset cache — a stale
// bundle is what made the first live push fail against a rotated VAPID key.
// v4 -> v5: several reminder times per routine. The service worker itself is
// unchanged; the bump is to drop the v4 asset cache so installed apps actually
// run the new bundle rather than serving the old one cache-first.
// v5 -> v6: "Currently" becomes the base grade. Again no change to this file --
// index.html is precached above, so an installed app would go on serving the
// old hashed bundle and show the old reading indefinitely.
// v6 -> v7: Plan opens on Goals. Same reason again -- without the bump an
// installed app keeps the old bundle and still opens on Schedule.
// v7 -> v8: cardio goals normalise their unit. An installed app on the old
// bundle goes on reading a 1500 m swim as 1500 km.
// v8 -> v9: cardio duration is optional and calories can come from distance.
// v9 -> v10: phase 3 puts a projected date on grade goals.
// v10 -> v11: gym sessions score by content, Settings gains the build readout
// and a Climbs CSV export.
// v11 -> v12: grade goals drop the percentage bar.
// v38 -> v39: the page reloads once when a new worker takes over, and checks for
// one when the app returns to the foreground (src/main.jsx). Bumped so the
// installed apps still on v38 receive the bundle that does the reloading.
// v39 -> v40: an achieved goal keeps its slot as a Complete! card; the Achieved
// list under Plan > Goals is gone.
// v40 -> v41: an Own goal's target rate is a blend — the base rate halved, worth
// two sends, plus the real sends since the first — so a send never pushes the
// date out (BTL-B49).
// v41 -> v42: the logger's venue chips come from the whole session log, so a
// wall climbed at before location existed is a tap; the most recent venues are
// offered when none is within 300 m; the pin says what it found.
// v42 -> v43: the guide, /help.html — every screen in plain words, linked from the
// explainer; the explainer links back. A HELP chip in the header opens a sheet with the
// guide and the feedback widget.
// v43 -> v44: the History climb summary carries the grade per outcome — "9 Flash
// to V3 · 1 Att at V4" — instead of a "Top" that read a lone attempt as a send.
// v44 -> v45: Settings › Account › Delete account… (BTL-B32), and the guide's
// Your data chapter says how it works.
// v45 -> v46: a reminder tap opens its routine — the open app is sent the link
// by message, a cold start reads /log?routine= (BTL-B64). Plus B63, B65, B66.
// v46 -> v47: /privacy.html, linked from Settings, the guide and the sign-in
// screen (BTL-B26).
// v79 -> v80: Manage › Join code › Poster (PDF) (BTL-B120).
// v80 -> v81: Google sign-in in the installed app, by redirect through
// /__/auth/ on this origin — which this worker now leaves alone (BTL-B123).
// v82 -> v83: Repeat replaces Project as a climb outcome (BTL-B126).
// v83 -> v84: the app shell scrolls in <main>; the tabs are a row, not fixed (BTL-B127).
// v90 -> v91: a single exercise no longer shows struck through in History's edit (BTL-B155).
// v91 -> v92: a gym session is saved as you go and stays open until Done (BTL-B154).
// v92 -> v93: the climb logger's hint says the outcome is about today (BTL-B157).
// v93 -> v94: three built-in exercises — Prone Y-Raise, External Rotation, Lock-off Hold (BTL-B158).
// v94 -> v95: new built-ins survive the cloud copy on sign-in (BTL-B159).
// v95 -> v96: Lock-off Hold's note says where the bar is at 90 degrees (BTL-B160).
// v96 -> v97: two built-in training routines — Pull Strength, Climber's Prehab (BTL-B161).
// v101 -> v102: built-in exercise Prone Band Pull-Down (BTL-B171).
// v102 -> v103: Claude as an optional coach AI beside Groq (BTL-B172).
// v103 -> v104: the coach's longer view, off periods on Log › Health (BTL-B173).
// v104 -> v105: illness detail on Ill periods, kept on the device (BTL-B174).
// v105 -> v106: bug batch — local dates, comp sessions deletable, friends add, grip edge, comp editor copy (BTL-B138–B142, B107).
// v106 -> v107: dead code deleted — FriendsSheet, WidgetEdge variants, two unread profile fields (BTL-B143).
// v107 -> v108: the coach tip shows one sentence, not the model counting its words (BTL-B175).
// v108 -> v109: hang routine times count the rests, Due today ticks what is done, three labels (BTL-B176–B178).
// v109 -> v110: the quicker climb logger — the grade stays picked, your own grades first, undo, tap to change (BTL-B181).
// v110 -> v111: a recap when a climb session ends, Ask your coach about it, AI only with a key that works (BTL-B182, B183).
// v111 -> v112: an Update button when a new version lands while the app is in use, and the
// bundle is precached with the page that names it (BTL-B184).
// v112 -> v113: the Dashboard opens on climbing, one card at the top (BTL-B186).
// v113 -> v114: the mood log, and its daily question (BTL-B187).
// v114 -> v115: the daily mood notification (BTL-B190), and whole dates under the
// weight chart (BTL-B189).
// v116 -> v117: answering the mood notification goes on to the Dashboard (BTL-B195).
// v117 -> v118: tapping a notification no longer closes a running hang timer (BTL-B194).
// v118 -> v119: an off period can be edited, and the header stays clear of the iOS fade
// (BTL-B196, B197).
// v119 -> v120: off periods in History and on the calendar (BTL-B198).
var CACHE_NAME = 'betalog-v120'

// Cache app shell on install — and the hashed scripts and styles index.html
// names. The page can go on running the old bundle for a while after this
// worker takes over, and activating deletes the old cache: without the new
// bundle in hand, opening the app with no signal then was a blank screen.
// All or nothing: if any of it fails, the old version stays.
self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return fetch('/', { cache: 'no-cache' }).then(function (res) {
        if (!res.ok) throw new Error('No app shell: ' + res.status)
        return res.text()
      }).then(function (html) {
        var assets = html.match(/\/assets\/[^"']+/g) || []
        return cache.addAll([
          '/',
          '/index.html',
          '/manifest.json',
          '/icon.svg',
          '/favicon.svg',
        ].concat(assets.filter(function (a, i) { return assets.indexOf(a) === i })))
      })
    })
  )
  self.skipWaiting()
})

// Clean old caches on activate
self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE_NAME })
            .map(function (k) { return caches.delete(k) })
      )
    })
  )
  self.clients.claim()
})

// Network-first for API calls, cache-first for app assets
self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url)

  // Never cache API calls or external resources
  if (url.origin !== self.location.origin || e.request.method !== 'GET') return

  // Firebase's sign-in handler, proxied to firebaseapp.com (functions/__/auth).
  // It must always come from the network: a cached handler page or script
  // would break Google sign-in until the cache name changed.
  if (url.pathname.indexOf('/__/') === 0) return

  e.respondWith(
    caches.match(e.request).then(function (cached) {
      var fetched = fetch(e.request).then(function (response) {
        // Cache successful responses
        if (response.ok) {
          var clone = response.clone()
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(e.request, clone)
          })
        }
        return response
      }).catch(function () {
        // Network failed: the cached version, or for a page of the app that was
        // never fetched on its own (/log, /history) the app shell it runs in.
        if (!cached && e.request.mode === 'navigate' && url.pathname.indexOf('.') === -1) return caches.match('/')
        return cached
      })
      // Return cached immediately if available, but still update in background
      return cached || fetched
    })
  )
})

// ---------------------------------------------------------------------------
// Push reminders (Route B)
//
// The betalog-push Worker sends one message per due schedule entry, already
// shaped as {title, body, tag, url} by notificationFor() in src/lib/pushSchedule.js.
// Nothing is decided here: this worker renders what it is given, so the copy and
// the deep link stay in one tested place.
// ---------------------------------------------------------------------------

self.addEventListener('push', function (e) {
  var payload = {}
  try {
    payload = e.data ? e.data.json() : {}
  } catch {
    // A push with no body or a non-JSON body still deserves a notification —
    // iOS in particular will show its own generic one if we do not, and a
    // BetaLog-branded fallback beats "This website has been updated".
    payload = {}
  }

  // The daily mood reminder travels as an ordinary schedule entry, so the push
  // Worker words it as a training session. Its own words are put on here, which
  // needs no Worker deploy (BTL-B190). The id is MOOD_ENTRY_ID in lib/mood.js.
  if (payload.entryId === 'mood') payload.body = 'Tap to log your mood'

  var title = payload.title || 'BetaLog'
  var options = {
    body: payload.body || 'Time to train',
    // Own icon rather than the manifest default: notification icons are raster
    // on most platforms, and this gives one place to swap in a PNG if the SVG
    // does not render on a device.
    icon: '/icon.svg',
    badge: '/icon.svg',
    // Collapses a repeat of the same reminder onto the existing notification
    // instead of stacking a second copy.
    tag: payload.tag || 'betalog-reminder',
    renotify: false,
    data: { url: payload.url || '/log', entryId: payload.entryId || null },
  }

  // waitUntil keeps the worker alive until the notification is actually shown.
  // Without it the browser may kill us first and the push is silently lost.
  e.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', function (e) {
  e.notification.close()
  var target = (e.notification.data && e.notification.data.url) || '/log'

  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      // Focus an open window if there is one, otherwise open a new one.
      // client.navigate() is deliberately not used: on an installed iOS web app
      // it can reject, and the old fallback chain then swallowed the failure, so
      // tapping a notification did nothing at all. Instead the open app is told
      // where to go by message and routes itself (App.jsx, BTL-B64).
      for (var i = 0; i < list.length; i++) {
        var client = list[i]
        if ('focus' in client) {
          client.postMessage({ type: 'betalog-open', url: target })
          return client.focus()
        }
      }
      return self.clients.openWindow ? self.clients.openWindow(target) : undefined
    })
  )
})
