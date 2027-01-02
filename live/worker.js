// Open roads: everybody riding a route sees everybody else on it. Nothing is stored or logged: each rider's place is
// kept in memory for a few seconds, and gone when they stop. Each app sends once a second over one WebSocket:
//   {"id","name","kit","key","d","v","lap","w":0|1,"riding", "go"?: true, "ghost"?: {"d","v","state","left","w"}}
// (or just {"here":true} from those riding unseen, or running: they are counted and nothing else)
// and each message is answered: {"riders":[the nearest 10 on this route], "dots":[metres, ...], "go"?: seconds, "ghost"?: {...}}
// GET /online answers {"online": n}, how many are riding or running now: a number and nothing else.
// Apart from that it passes Strava's notices on to the ride server (hook below), and keeps the shared history (account.js):
// that one is stored, for riders who said yes, and is not switched off by LIVE.
// One address may ask only so often (LIMIT in wrangler.jsonc), and a socket that keeps sending too fast is closed.
// One object holds every route: incoming messages count 20 to 1 on the free plan, and one object stays well inside its daily hours.
import { DurableObject } from 'cloudflare:workers';
import { account } from './account.js';
export { Account } from './account.js';

const KEEP = 12e3, NEAR = 10, DOTS = 100, SOCKETS = 300, PER_ADDRESS = 12, SIZE = 600, GAP = 500, HASTY = 30, START = 50, COUNT = 10e3, GHOST = 500;
const off = env => env.LIVE === 'off';
const OPEN = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' }; // the website asks from another address

// Strava takes a notice address only on the usual web port, which on the Pi belongs to something else, so its notices come
// here and are passed on to the ride server. Only those about an athlete go on; news of activities is dropped. The Pi checks
// the proof of the address and confirms every notice itself, so nothing secret is here. Works whether or not riding is off.
const PI = 'https://homepi.tail8d2acd.ts.net:8443/strava-hook';
async function hook(request, env) {
  let body;
  if (request.method === 'POST') {
    body = await request.text();
    if (body.length > 2000) return new Response('too large', { status: 413 });
    try { if (JSON.parse(body).object_type !== 'athlete') return Response.json({}); } catch (e) { return new Response('bad request', { status: 400 }); }
  } else if (request.method !== 'GET') return new Response('not found', { status: 404 });
  if (await tooOften(request, env)) return new Response('too many requests', { status: 429 }); // only what would reach the Pi
  try { // an answer that isn't a success makes Strava try again
    const r = await fetch((env.HOOK || PI) + new URL(request.url).search, { method: request.method, body, redirect: 'manual', signal: AbortSignal.timeout(1800) });
    return new Response(r.body, { status: r.status, headers: { 'Content-Type': 'application/json' } });
  } catch (e) { return new Response('the ride server is not answering', { status: 502 }); }
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === '/strava-hook') return hook(request, env);
    if (path.startsWith('/account/')) return await tooOften(request, env) ? new Response('too many requests', { status: 429, headers: { 'Access-Control-Allow-Origin': '*' } }) : account(request, env);
    if (path === '/') return Response.json({ live: off(env) ? 'off' : 'running' });
    const count = path === '/online' && request.method === 'GET';
    if (!count && (path !== '/live' || request.headers.get('Upgrade') !== 'websocket')) return new Response('not found', { status: 404 });
    if (count && off(env)) return Response.json({ online: 0 }, { headers: OPEN });
    if (await tooOften(request, env)) return new Response('too many requests', { status: 429, headers: OPEN });
    return env.ROADS.get(env.ROADS.idFromName('all')).fetch(request);
  }
};

/* new sockets and counts per address, roughly: Cloudflare counts at each of its sites. Without the counter everyone gets in */
async function tooOften(request, env) {
  try { return !(await env.LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') || '-' })).success; } catch (e) { return false; }
}

const number = (v, lo, hi) => { if (typeof v !== 'number' || !Number.isFinite(v)) throw Error('number'); return Math.min(hi, Math.max(lo, v)); };
const text = (v, n) => Array.from(String(v ?? '').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '')).slice(0, n).join('');
function clean(j) {
  if (!j || !/^[0-9a-f]{8,20}$/.test(j.id) || !/^(?!pack-|own)[a-z0-9]+(-[a-z0-9]+)*(\.\d{1,3})?$/.test(j.key) || j.key.length > 40) throw Error('rider');
  return { id: j.id, name: text(j.name, 20).trim() || 'Rider', kit: /^[a-z]{1,12}$/.test(j.kit) ? j.kit : 'grey', key: j.key,
    d: number(j.d, 0, 1e6), v: number(j.v, 0, 40), lap: number(j.lap, 0, 999) | 0, w: j.w ? 1 : 0, riding: !!j.riding };
}
const ghostOf = g => g && [1, 2, 3].includes(g.state) ? { state: g.state, left: number(g.left, 0, 9999) | 0, d: number(g.d, 0, 1e6), v: number(g.v, 0, 40), w: number(g.w, 0, 3000) | 0 } : null;

export class Roads extends DurableObject {
  riders = new Map(); // socket -> {at, rider, ghost}
  starts = new Map(); // route -> {at, d}: a "Start together" countdown
  hasty = new WeakMap(); // socket -> {at, n}: messages in a row sent too soon after the one before

  async fetch(request) {
    if (request.headers.get('Upgrade') !== 'websocket') {
      const now = Date.now();
      return Response.json({ online: [...this.riders.values()].filter(o => now - o.at <= KEEP).length }, { headers: OPEN });
    }
    const address = request.headers.get('CF-Connecting-IP') || '-', open = this.ctx.getWebSockets();
    if (open.length >= SOCKETS || this.ctx.getWebSockets(address).length >= PER_ADDRESS) return new Response('full', { status: 503 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server, [address]);
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws, message) {
    if (off(this.env)) { ws.send('{"off":true}'); ws.close(1000, 'off'); this.riders.delete(ws); return; }
    const now = Date.now(), old = this.riders.get(ws), last = this.hasty.get(ws), n = last && now - last.at < GAP ? last.n + 1 : 0;
    this.hasty.set(ws, { at: now, n });
    if (n >= HASTY) { this.riders.delete(ws); ws.close(1008, 'too fast'); return; }
    let me, ghost, go;
    try {
      if (typeof message !== 'string' || message.length > SIZE) throw Error('size');
      const j = JSON.parse(message);
      if (j && j.here === true) { this.riders.set(ws, { at: now }); ws.send('{}'); return; } // counted, not seen
      me = clean(j); ghost = ghostOf(j.ghost); go = j.go === true;
    } catch (e) { this.riders.delete(ws); ws.close(1008, 'bad message'); return; }
    if (old && now - old.at < GAP && !go) { ws.send('{"slow":true}'); return; }
    this.riders.set(ws, { at: now, rider: me, ghost });

    let start = this.starts.get(me.key);
    if (start && now - start.at > 3000) { this.starts.delete(me.key); start = undefined; }
    if (go && !start && !me.riding) this.starts.set(me.key, start = { at: now + COUNT, d: me.d });

    const others = [];
    let silvio = null;
    for (const [s, o] of this.riders) {
      if (now - o.at > KEEP) { this.riders.delete(s); continue; }
      const r = o.rider;
      if (s === ws || !r || r.key !== me.key || r.id === me.id) continue;
      const far = Math.abs(r.d - me.d);
      others.push([far, r, o.at]);
      if (o.ghost && far < GHOST && (!silvio || r.id < silvio.owner)) silvio = { owner: r.id, at: o.at, ...o.ghost };
    }
    others.sort((a, b) => a[0] - b[0]);
    const reply = {
      riders: others.slice(0, NEAR).map(([, r, at]) => ({ ...r, age: (now - at) / 1000 })),
      dots: others.slice(NEAR, NEAR + DOTS).map(([, r]) => Math.round(r.d))
    };
    if (start && Math.abs(me.d - start.d) < START) reply.go = (start.at - now) / 1000;
    if (silvio) { const { owner, at, ...g } = silvio; reply.ghost = { id: '5117' + owner.slice(0, 12), key: me.key, age: (now - at) / 1000, ...g }; }
    ws.send(JSON.stringify(reply));
  }

  webSocketClose(ws) { this.riders.delete(ws); try { ws.close(); } catch (e) { } }
  webSocketError(ws) { this.riders.delete(ws); }
}
