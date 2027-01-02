// Shared history: a rider's rides on all their devices, one object for each Strava ID. A ride is what the Pi's ride record
// holds (server/ride_history.py) and nothing else: [day, world, finished, metres, metres climbed, seconds, run].
// Cloudflare never sees a Strava sign-in. A device signed in to Strava through the Pi gets a one-time pass there; the Pi is
// asked whose it is, and the device is then given its own key, of which only the fingerprint is stored.
// All requests are POSTs of JSON:
//   /account/join   {"pass"}                          -> {"key", "rides", "removed"}
//   /account/sync   {"key", "add": [...], "remove": [...]} -> {"rides", "removed"}
//   /account/leave  {"key"}     this device stops; the record stays
//   /account/delete {"key"}     the record goes, with every device's key
//   /account/gone   {"athlete"} from the Pi (a record was deleted there, or Strava ended the permission); confirmed with the Pi first
import { DurableObject } from 'cloudflare:workers';

const PI = 'https://homepi.tail8d2acd.ts.net:8443';
export const RIDES = 5000, BATCH = 2000, KEYS = 20, REMOVED = 500, BODY = 400e3;
export const NAMES = {
  'Amsterdam, Edam, Purmerend': 'amsterdam', 'Death Road, Bolivia': 'bolivia', 'Death Road, uphill': 'bolivia-up',
  'Champlain Lookout': 'champlain', 'Frank Kenny Road': 'frank-kenny', 'Moraine Lake, Banff': 'moraine',
  'Sir George-Étienne Cartier Parkway': 'parkway', 'Port de Pollença, Mallorca': 'pollenca',
  'Mount Rushmore loop, South Dakota': 'rushmore', 'Mont-Tremblant triathlon course': 'tremblant', 'Mont-Tremblant 70.3': 'tremblant',
  'Circuit Gilles Villeneuve': 'villeneuve', 'Velodrome race': 'velodrome', 'Panathenaic Stadium, Athens': 'athens'
};
const OPEN = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' };
const say = (status, body) => Response.json(body, { status, headers: OPEN });

/* ---------- the rides, as server/ride_history.py treats them ---------- */
const whole = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const dayOf = d => { const t = /^20\d\d-\d\d-\d\d$/.test(d) ? Date.parse(d + 'T00:00:00Z') : NaN; return Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== d ? null : t / 864e5; };
const worldOf = (course, name) => {
  const key = String(course || '').replace(/\.\d+$/, '');
  if (/^[a-z][a-z0-9-]{1,30}$/.test(key) && !/^(own|pack)/.test(key)) return key;
  return Object.hasOwn(NAMES, name) ? NAMES[name] : name || key ? 'other' : '';
};
/* a ride as a device sends it (web/core.js record()) or as stored, checked; null for what isn't one */
export function clean(r) {
  if (Array.isArray(r)) r = { date: r[0], course: r[1] === 'other' ? 'own' : r[1], done: r[2] === 1, m: r[3], up: r[4], secs: r[5], run: r[6] === 1 };
  if (!r || typeof r !== 'object' || dayOf(r.date) === null || !whole(r.m, 0, 1e6) || !whole(r.up, 0, 3e4) || !whole(r.secs, 1, 36e4)) return null;
  return [r.date, worldOf(r.course, typeof r.name === 'string' ? r.name : ''), r.done === true ? 1 : 0, r.m, r.up, r.secs, r.run === true ? 1 : 0];
}
const like = (a, b) => a[3] === b[3] && a[5] === b[5] && a[6] === b[6] && Math.abs(dayOf(a[0]) - dayOf(b[0])) <= 1 && (a[1] === b[1] || a[1] === 'other' || b[1] === 'other');
const nearest = (list, r) => list.filter(o => like(o, r)).sort((a, b) => Math.abs(dayOf(a[0]) - dayOf(r[0])) - Math.abs(dayOf(b[0]) - dayOf(r[0])))[0];
/* adds the rides not there yet, except those the rider removed; each kept ride answers for one sent ride */
export function merge(kept, sent, removed = []) {
  const free = kept.slice();
  for (const r of sent.slice().sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)) {
    const o = nearest(free, r);
    if (o) { free.splice(free.indexOf(o), 1); o[2] = Math.max(o[2], r[2]); o[4] = Math.max(o[4], r[4]); if (o[1] === 'other') o[1] = r[1]; }
    else if (kept.length < RIDES && !nearest(removed, r)) kept.push(r);
  }
  return kept;
}

/* ---------- one rider ---------- */
export class Account extends DurableObject {
  async read() { const s = this.ctx.storage; return { rides: await s.get('rides') || [], removed: await s.get('removed') || [], keys: await s.get('keys') || [] }; }

  async join(hash, sent, erase) {
    if (erase) await this.ctx.storage.deleteAll();
    const a = await this.read();
    merge(a.rides, sent, a.removed);
    await this.ctx.storage.put({ rides: a.rides, removed: a.removed, keys: [...a.keys, hash].slice(-KEYS) });
    return { rides: a.rides, removed: a.removed };
  }

  /* null: not a key of this rider (never was, left, or the record was deleted) */
  async use(hash, what, add = [], remove = []) {
    const a = await this.read();
    if (!a.keys.includes(hash)) return null;
    if (what === 'delete') { await this.ctx.storage.deleteAll(); return {}; }
    if (what === 'leave') { await this.ctx.storage.put('keys', a.keys.filter(k => k !== hash)); return {}; }
    const before = JSON.stringify(a);
    for (const r of remove) {
      const o = nearest(a.rides, r);
      if (o) a.rides.splice(a.rides.indexOf(o), 1);
      if (!nearest(a.removed, r)) a.removed = [...a.removed, r].slice(-REMOVED);
    }
    merge(a.rides, add, a.removed);
    if (JSON.stringify(a) !== before) await this.ctx.storage.put({ rides: a.rides, removed: a.removed });
    return { rides: a.rides, removed: a.removed };
  }

  async wipe() { await this.ctx.storage.deleteAll(); }
}

/* ---------- requests ---------- */
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
const fingerprint = async key => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))));
async function askPi(env, what) {
  try {
    const r = await fetch((env.PI || PI) + '/strava', { method: 'POST', body: JSON.stringify(what), headers: { 'Content-Type': 'text/plain' }, redirect: 'manual', signal: AbortSignal.timeout(15000) });
    return [r.status, await r.json()];
  } catch (e) { return [502, null]; }
}

export async function account(request, env) {
  if (request.method !== 'POST') return say(404, { error: 'not found' });
  const what = new URL(request.url).pathname.slice('/account/'.length);
  if (!['join', 'sync', 'leave', 'delete', 'gone'].includes(what)) return say(404, { error: 'not found' });
  let j;
  try {
    if (Number(request.headers.get('Content-Length')) > BODY) return say(413, { error: 'too large' });
    const text = await request.text();
    if (text.length > BODY) return say(413, { error: 'too large' });
    j = JSON.parse(text);
    if (!j || typeof j !== 'object') throw Error('body');
  } catch (e) { return say(400, { error: 'bad request' }); }
  const rider = id => env.ACCOUNTS.get(env.ACCOUNTS.idFromName(id));

  if (what === 'join') {
    if (!/^[0-9a-f]{32}$/.test(j.pass)) return say(400, { error: 'bad request' });
    const [status, who] = await askPi(env, { do: 'cloud_who', pass: j.pass });
    if (status !== 200 || !who || !/^\d{1,20}$/.test(who.athlete)) return say(502, { error: "The ride server didn't confirm this device. Try again later." });
    const key = who.athlete + '.' + hex(crypto.getRandomValues(new Uint8Array(16)));
    const kept = await rider(who.athlete).join(await fingerprint(key), (who.rides || []).map(clean).filter(Boolean), who.erase === true);
    return say(200, { key, ...kept });
  }
  if (what === 'gone') {
    if (!/^\d{1,20}$/.test(j.athlete)) return say(400, { error: 'bad request' });
    const [status, said] = await askPi(env, { do: 'cloud_gone', athlete: j.athlete });
    if (status !== 200 || !said || said.gone !== true) return say(403, { erased: false });
    await rider(j.athlete).wipe();
    return say(200, { erased: true });
  }
  const m = /^(\d{1,20})\.[0-9a-f]{32}$/.exec(j.key);
  const list = l => l === undefined ? [] : Array.isArray(l) && l.length <= BATCH ? l.map(clean).filter(Boolean) : null;
  const add = list(j.add), remove = list(j.remove);
  if (!m || !add || !remove) return say(400, { error: 'bad request' });
  const done = await rider(m[1]).use(await fingerprint(j.key), what, add, remove);
  return done ? say(200, done) : say(401, { error: 'signed out' });
}
