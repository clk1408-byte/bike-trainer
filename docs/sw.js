/* Keeps the app on this laptop, so it opens without internet. tools/make_web.py fills in the two lists: every file with its fingerprint.
   The app itself is fetched when it is new. A ride is fetched when it is chosen, and again only when one of its files has changed.
   A ride always comes from one set of files: all new, or, without internet, all from the last complete set. */
const APP = {"three.min.js": "9274bbcec8d9", "pic-amsterdam-home.jpg": "c4785483b730", "pic-amsterdam.jpg": "ec33cb917a2b", "pic-athens.jpg": "753c4625a2cc", "pic-bolivia-up.jpg": "373b2ea2afcd", "pic-bolivia.jpg": "1bd3f4240f7c", "pic-central-park.jpg": "bcefb0d3a192", "pic-champlain.jpg": "7ae4b127b296", "pic-dubai.jpg": "0f13b5b18f2b", "pic-frank-kenny.jpg": "bfbb6b0bcb47", "pic-mexico-city.jpg": "b183ac24fd5b", "pic-moraine.jpg": "bebabc3056d0", "pic-paris.jpg": "6bf498e44d6a", "pic-parkway.jpg": "91483f204dd7", "pic-pollenca.jpg": "8d0fe5ae68a6", "pic-run-amsterdam-home.jpg": "68d8ef3e1de6", "pic-run-amsterdam.jpg": "9b4f9ab27009", "pic-run-bolivia-up.jpg": "1e666fdfd903", "pic-run-bolivia.jpg": "b51bdbf6809c", "pic-run-frank-kenny.jpg": "739451c6ab3b", "pic-run-parkway.jpg": "9106f15d4cb5", "pic-run-tremblant.jpg": "4bed63df5b0b", "pic-run-villeneuve.jpg": "87460b1ef827", "pic-rushmore.jpg": "6405c246f5f9", "pic-tremblant.jpg": "bd95013f8417", "pic-velodrome.jpg": "0a354ea6ce3d", "pic-villeneuve.jpg": "e6af0ee9eba3", "riders/coral.jpg": "160eb34875cc", "riders/ember.jpg": "872ad5e25594", "riders/forest.jpg": "fde384ebd125", "riders/grey.jpg": "7034158d1182", "riders/navy.jpg": "7e9422b8eeeb", "riders/olive.jpg": "135cf7a5dba0", "riders/ruby.jpg": "207b556989a5", "riders/run-coral.jpg": "3efac676453f", "riders/run-ember.jpg": "686e8db81c5a", "riders/run-forest.jpg": "129d381c544b", "riders/run-grey.jpg": "946e2a7eb295", "riders/run-navy.jpg": "6e725b01c659", "riders/run-olive.jpg": "6be7bc30110b", "riders/run-ruby.jpg": "cdb057f70ea3", "riders/run-sky.jpg": "a2e3070b2ebd", "riders/run-stripe.jpg": "dbe6d035fcc2", "riders/run-sunny.jpg": "ebc05ea00516", "riders/run-violet.jpg": "890e5670e5fa", "riders/sky.jpg": "2918f10e5846", "riders/stripe.jpg": "c1b0c1e8c987", "riders/sunny.jpg": "9a6f719da58e", "riders/violet.jpg": "c5237f2fc02d", "about.html": "7a3e1694f97e", "index.html": "24abbfa891d4", "manifest.json": "f60b9b1e94d0", "favicon.ico": "56fa8d275628", "ride-192.png": "0a75f4492e3d", "ride-512.png": "40a042e2814f", "ride-mask-512.png": "01a4cf8ce5ce", "ride-touch-180.png": "557eeb58820f", "splash-name.webp": "7fcdd3f90a8e", "splash.webp": "a26532d12572", "strava-connect.svg": "cc5b78798ae0", "tab-32.png": "c4f79e75366b", "tab-48.png": "e5d824750ba0", "tab-96.png": "a38dd8b37ed6"}, RIDES = {"amsterdam": {"amsterdam.json": "9ceca46cb8e5", "amsterdam-map.json": "686eaffcc215", "amsterdam-scan.bin": "9917357c7885"}, "bolivia": {"bolivia.json": "c1e07942a1cf", "bolivia-map.json": "945db8868402", "bolivia-scan.bin": "6351f8d2308e"}, "central-park": {"central-park.json": "ea092ed23b3b", "central-park-map.json": "61f9cb29e2bf", "central-park-scan.bin": "485a997ac7d0", "central-park-music.json": "833a7a18f227"}, "champlain": {"champlain.json": "c861cc890b2c", "champlain-map.json": "cc0325333e60", "champlain-scan.bin": "05bbf3effdd0"}, "dubai": {"dubai.json": "26dde9789f97", "dubai-map.json": "8b34d73012ba", "dubai-scan.bin": "553e548dbee0"}, "frank-kenny": {"frank-kenny.json": "1bb2d168e594", "frank-kenny-map.json": "09add548b323", "frank-kenny-scan.bin": "4389bf23dd71"}, "mexico-city": {"mexico-city.json": "3487ceb4f18c", "mexico-city-map.json": "af37783becde", "mexico-city-scan.bin": "56e982f4c43b"}, "moraine": {"moraine.json": "ff5977f04170", "moraine-map.json": "cfb32bbf8168", "moraine-scan.bin": "577b5feedcb6"}, "paris": {"paris.json": "38c43e8d181d", "paris-map.json": "956983cac6a1", "paris-scan.bin": "f63d16553b7c"}, "parkway": {"parkway.json": "04a74b09f19e", "parkway-map.json": "528fed2d0124", "parkway-scan.bin": "53a69d0e6d6a"}, "pollenca": {"pollenca.json": "cd27e6dcbf6e", "pollenca-map.json": "91f58d042cce", "pollenca-scan.bin": "a8816433ff63"}, "rushmore": {"rushmore.json": "c2d32d131e0f", "rushmore-map.json": "4fa41fe1fd72", "rushmore-scan.bin": "a5eca635ad8f"}, "tremblant": {"tremblant.json": "e3303c208817", "tremblant-map.json": "dd178d962ab3", "tremblant-scan.bin": "de4d147a19f2"}, "villeneuve": {"villeneuve.json": "d8cec2040cfe", "villeneuve-map.json": "42d02df33806", "villeneuve-scan.bin": "0dcfb9970ce9"}, "bolivia-up": {"bolivia-up.json": "bd7fa1671199", "bolivia.json": "c1e07942a1cf", "bolivia-map.json": "945db8868402", "bolivia-scan.bin": "6351f8d2308e"}}, STORE = 'world-files';
const here = f => new URL(f, self.registration.scope).href, key = (f, h) => here(f) + '?is=' + h, all = Object.assign({}, APP, ...Object.values(RIDES)), jobs = {};
const print = async b => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b)).slice(0, 6), v => v.toString(16).padStart(2, '0')).join('');
const tell = m => self.clients.matchAll({ includeUncontrolled: true }).then(l => l.forEach(c => c.postMessage(m)));

/* one file from the internet, checked against its fingerprint */
async function get(f, h, more) {
  for (const mode of ['no-cache', 'reload']) {
    const r = await fetch(here(f), { cache: mode }); if (!r.ok) throw Error(f + ' ' + r.status);
    const parts = [], reader = r.body.getReader(); for (let x; !(x = await reader.read()).done;) { parts.push(x.value); if (more) more(x.value.length); }
    const b = await new Blob(parts).arrayBuffer(); if (await print(b) === h) return new Response(b, { headers: { 'Content-Type': r.headers.get('Content-Type') || 'application/octet-stream' } });
  }
  throw Error(f + ' is not the file this version expects');
}
async function keep(list, more) {
  const c = await caches.open(STORE);
  await Promise.all(Object.entries(list).map(async ([f, h]) => { if (!await c.match(key(f, h))) await c.put(key(f, h), await get(f, h, more)); }));
}
/* the files of a ride: this version's, or the last complete set when there is no internet */
const ride = k => jobs[k] = jobs[k] || (async () => {
  const c = await caches.open(STORE), had = await c.match(here('set-' + k)), old = had && await had.json(); let n = 0, at = 0;
  if (old && JSON.stringify(old) === JSON.stringify(RIDES[k])) return old;
  try {
    await keep(RIDES[k], b => { n += b; if (n - at > 3e5) { at = n; tell({ ride: k, mb: Math.round(n / 1e5) / 10 }); } });
    await c.put(here('set-' + k), new Response(JSON.stringify(RIDES[k])));
    for (const f in old || {}) if (old[f] !== RIDES[k][f] && !Object.keys(RIDES).some(q => q !== k && f in RIDES[q])) await c.delete(key(f, old[f])); // a file that two rides share goes with the next version
    return RIDES[k];
  } catch (e) { if (!old) { delete jobs[k]; throw e; } setTimeout(() => delete jobs[k], 30000); return old; } // the whole old set for a while, then try again
})();
/* versions up to 1.30 kept everything in one store per version: take over what is there, so nothing is fetched twice */
async function takeOver() {
  const c = await caches.open(STORE);
  for (const n of (await caches.keys()).filter(n => n.startsWith('ride-'))) {
    const o = await caches.open(n);
    for (const f in all) { if (await c.match(key(f, all[f]))) continue; const r = await o.match(here(f === 'index.html' ? './' : f)); if (r && await print(await r.clone().arrayBuffer()) === all[f]) await c.put(key(f, all[f]), r); }
    for (const k in RIDES) { // a whole ride from the old store stays usable without internet, even if it has changed since
      if (await c.match(here('set-' + k))) continue; const set = {}; for (const f in RIDES[k]) { const r = await o.match(here(f)); if (r) set[f] = await print(await r.clone().arrayBuffer()), await c.put(key(f, set[f]), r); }
      if (Object.keys(set).length === Object.keys(RIDES[k]).length) await c.put(here('set-' + k), new Response(JSON.stringify(set)));
    }
  }
}
/* this helper never opens a page again: it can't tell whether somebody is riding. ride.js does that itself (renew) */
self.addEventListener('install', e => e.waitUntil(takeOver().then(() => keep(APP)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const n of await caches.keys()) if (n.startsWith('ride-')) await caches.delete(n);
  const c = await caches.open(STORE), want = new Set(Object.entries(APP).map(x => key(...x)));
  for (const k in RIDES) { const s = await c.match(here('set-' + k)); want.add(here('set-' + k)); for (const x of [RIDES[k], s ? await s.json() : {}]) for (const f in x) want.add(key(f, x[f])); }
  for (const q of await c.keys()) if (!want.has(q.url)) await c.delete(q);
  await self.clients.claim();
})()));
/* two rides can share files (Death Road down and up): the one asked for last counts, or else the one that is complete on this device */
let last = '';
async function whose(ks) {
  if (ks.length === 1) return last = ks[0]; const c = await caches.open(STORE), l = ks.includes(last) ? [last, ...ks] : ks;
  for (const k of l) if (await c.match(here('set-' + k))) return last = k;
  return last = l[0];
}
self.addEventListener('message', e => { if (e.data && RIDES[e.data.keep]) e.waitUntil(ride(e.data.keep).catch(() => 0)); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), base = new URL(self.registration.scope); if (e.request.method !== 'GET' || u.origin !== base.origin || !u.pathname.startsWith(base.pathname)) return;
  const f = u.pathname.slice(base.pathname.length) || 'index.html', ks = Object.keys(RIDES).filter(k => f in RIDES[k]); if (!ks.length && !(f in APP)) return;
  e.respondWith((async () => { const k = ks.length ? await whose(ks) : '', h = k ? (await ride(k))[f] : APP[f], r = await (await caches.open(STORE)).match(key(f, h)); return r || fetch(e.request); })().catch(() => fetch(e.request)));
});
