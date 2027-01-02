/* The laptop version: Bluetooth, the ride and the recording. It offers the page the same "App" object as the Android app. */
const App = (() => {
  const C = CORE, $id = i => document.getElementById(i), DEMO = /[?&]demo\b/.test(location.search);
  const cfg = Object.assign({ tell: true, name: '', kg: 75, ftp: 200, kit: 'navy', group: '', visible: true, told: false, plan: 0, id: '', draft: true, auto: true, photos: true, bike: 8.165, race: false, ghost: true, pacer: true /* Christian, the runner's challenger */, beeps: true, sport: 'ride', pod: false, podPercent: 100, runPlan: 0, run5k: 0, runNudge: 0 }, read('settings'));
  function read(k) { try { return JSON.parse(localStorage.getItem('biketrainer.' + k)) || {}; } catch (e) { return {}; } }
  const write = (k, v) => { try { localStorage.setItem('biketrainer.' + k, JSON.stringify(v)); } catch (e) { } };
  const save = () => write('settings', cfg), rnd = n => crypto.getRandomValues(new Uint8Array(n));
  const ASKED = new URLSearchParams(location.search).get('route') || ''; // "Ride it" on a route's page (tools/make_pages.py)
  if (ASKED === 'athens') cfg.sport = 'run'; else if (ASKED === 'velodrome') cfg.sport = 'ride'; // the only way those two are done
  if (!cfg.id) { cfg.id = Array.from(rnd(8), b => b.toString(16).padStart(2, '0')).join(''); save(); }
  const log = [], note = t => { log.push(new Date().toTimeString().slice(0, 8) + ' ' + t); if (log.length > 400) log.shift(); };
  const laps = read('laps'); // laps: your ten best of each course
  // the Parkway was changed once and only its start moved: laps saved on the first course count on the second
  for (const k of ['parkway', 'run-parkway']) if (laps[k]) { laps[k + '.2'] = (laps[k + '.2'] || []).concat(laps[k]).sort((a, b) => b.kmh - a.kmh).slice(0, 10); delete laps[k]; write('laps', laps); }

  const HOME = () => ['clk1408-byte.github.io', 'gpxrideworld.com'].includes(location.hostname); // the real page, not a test or a copy

  // ---- which trainers people have ridden: one line per ride, or per connection that failed, to the Pi. Never who (server/ride_trainers.py) ----
  const tlog = (() => {
    const TO = window.__trainerLog || (HOME() ? 'https://homepi.tail8d2acd.ts.net:8443/trainer' : ''); // only the real page reports, never a test or a copy
    const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || /Mac/.test(ua) && navigator.maxTouchPoints > 1, mac = !ios && /Mac/.test(ua), android = /Android/.test(ua);
    const system = () => (ios ? 'iPhone or iPad' : mac ? 'Mac' : android ? 'Android' : /Windows/.test(ua) ? 'Windows' : /CrOS/.test(ua) ? 'ChromeOS' : 'Linux') + ', ' + (/Bluefy/.test(ua) ? 'Bluefy' : /Edg/.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'another browser');
    /* the name a trainer sends, without an owner's name or a serial number */
    const model = n => String(n || '').replace(/\S+['’]s\b\s*/g, '').replace(/[ _#:-]+(?=[0-9A-F]*[0-9])[0-9A-F]{3,}(?![0-9A-Za-z])/gi, '').slice(0, 40);
    const about = () => ({ device: ios || android ? 'phone' : 'laptop', system: system(), app: 'web ' + (window.BUILD || '') });
    let now = null /* the trainer connected */, busy = false;
    const post = async () => {
      if (busy || !TO || !cfg.tell) return; busy = true;
      try {
        for (let l; (l = read('tout').list) && l.length;) {
          const r = await fetch(TO, { method: 'POST', body: JSON.stringify(l[0]), headers: { 'Content-Type': 'text/plain' }, credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(8000) });
          if (!r.ok && r.status !== 400 && r.status !== 413) break; // the Pi is full or not ready: another time
          write('tout', { list: (read('tout').list || []).slice(1) });
        }
      } catch (e) { note('trainer list: ' + e); } finally { busy = false; }
    };
    const queue = o => { if (!cfg.tell) return; write('tout', { list: (read('tout').list || []).concat(Object.assign(o, about())).slice(-20) }); post(); };
    return {
      ios, mac, android, post, trainerName: () => now ? now.model : '',
      /* a connection that didn't work: told once a day */
      failed(result) { const said = read('tsaid'), day = new Date().toDateString(), k = result + ' ' + (now ? now.model : ''); if (said[k] === day || !TO || !cfg.tell) return; write('tsaid', Object.assign(said, { [k]: day })); queue(Object.assign({ result }, now && { model: now.model, kind: now.kind })); },
      connected(name, kind) { now = { model: model(name), kind: ['Tacx', 'FTMS', 'Wahoo'][kind] }; const at = Date.now(), me = now; setTimeout(() => { if (now === me && trainer.state === 'on' && !(S.dataAt > at)) this.failed('no-watts'); }, 90000); },
      forget() { now = null; },
      resistance(ok) { if (now && (!ok || now.resistance !== 'refused')) now.resistance = ok ? 'confirmed' : 'refused'; },
      /* once a second while riding; written down every ten, so a ride that is cut short is told at the next opening */
      second(watts, cadence, kmh) {
        if (!now || !cfg.tell) return; let r = this.ride || read('tlog');
        if (!r.result || r.model !== now.model) { if (r.result) this.end(); r = { result: 'rode', model: now.model, kind: now.kind, secs: 0, drops: 0 }; }
        this.ride = r; r.secs++;
        if (watts > 0) r.watts = true; if (cadence > 0) r.cadence = true; if (kmh > 0) r.speed = true; r.resistance = now.resistance || (S.sent ? 'sent' : r.resistance); if (r.secs % 10 === 1) write('tlog', r);
      },
      dropped() { if (this.ride) this.ride.drops++; },
      /* the ride is over, finished or not */
      end() { const r = this.ride || read('tlog'); this.ride = null; write('tlog', {}); if (!r.result || r.secs < 10 || !r.watts) return; const { secs, ...o } = r; queue(Object.assign(o, { mins: Math.max(1, Math.round(secs / 60)) })); }
    };
  })();
  /* what to use instead, when this browser has no Bluetooth */
  const useThis = () => tlog.ios ? 'On an iPhone or iPad, install the free Bluefy browser from the App Store and open this same link in it. (Bluefy has not been tried with this app yet.)' : tlog.android ? 'Open this same link in Google Chrome.' : 'Open this same link in Google Chrome or Microsoft Edge.' + (tlog.mac ? ' Safari and Firefox will not work.' : '');
  const noBt = () => 'This browser can\'t connect to a trainer. ' + useThis();

  // ---- Bluetooth ----
  const u = v => typeof v === 'number' ? BluetoothUUID.canonicalUUID(v) : v, T5 = n => '6e40fec' + n + '-b5a3-f393-e0a9-e50e24dcca9e';
  const ID = { fec: T5(1), fecOut: T5(2), fecIn: T5(3), ftms: 0x1826, bike: 0x2AD2, ctl: 0x2AD9, power: 0x1818, meas: 0x2A63, wahoo: 'a026e005-0a7d-4ab3-97fa-f1500f9feb8b', hr: 0x180D, hrm: 0x2A37, mill: 0x2ACD, rsc: 0x1814, stride: 0x2A53 };
  const link = label => ({ label, dev: null, state: 'off', name: '', tries: 0, wanted: false, out: null, chain: Promise.resolve() });
  const trainer = link('trainer'), strap = link('strap'), mill = link('treadmill'); let kind = C.TACX, meter = C.SMART.meter(), controlled = false;
  const canBt = () => !!navigator.bluetooth;
  async function pick(l, any) {
    if (!canBt()) { say2(noBt()); return; }
    if (updating) { say2(WAIT + ' Press Connect again in a moment.'); return; }
    if (fresh && S.phase === 'idle' && [trainer, strap, mill].every(x => x.state === 'off')) { say2('Opening the newest version. Press Connect again after.'); location.reload(); return; }
    const opt = l === trainer ? [ID.fec, ID.ftms, ID.power] : l === mill ? [ID.ftms, ID.rsc] : [ID.hr];
    const filters = l === trainer ? [{ services: [ID.fec] }, { services: [ID.ftms] }, { services: [ID.power] }, { namePrefix: 'Tacx' }, { namePrefix: 'KICKR' }, { namePrefix: 'Wahoo' }] : l === mill ? [{ services: [ID.ftms] }, { services: [ID.rsc] }, { namePrefix: 'HZ_' }] : [{ services: [ID.hr] }, { namePrefix: 'HRM' }];
    let d; try { d = await navigator.bluetooth.requestDevice(any ? { acceptAllDevices: true, optionalServices: opt } : { filters, optionalServices: opt }); }
    catch (e) { note(l.label + ' choice: ' + e); if (l === trainer) { tlog.forget(); tlog.failed(e.name === 'NotFoundError' && !/adapter|turned off/i.test(e.message) ? 'not-picked' : 'bluetooth-off'); } if (e.name !== 'NotFoundError') l.state = 'failed'; else if (/adapter|turned off/i.test(e.message)) l.state = 'nobt'; paint(); return; }
    use(l, d);
  }
  function use(l, d) {
    if (l.dev && l.dev !== d) { l.wanted = false; try { l.dev.gatt.disconnect(); } catch (e) { } }
    l.dev = d; l.name = d.name || 'device'; l.wanted = true; l.tries = 0; if (l === trainer) tlog.forget();
    if (!d.__heard) { d.__heard = true; d.addEventListener('gattserverdisconnected', () => { if (l.dev !== d) return; note(l.label + ' disconnected'); if (l === trainer && S.phase !== 'idle') tlog.dropped(); l.out = null; lost(l); if (l.wanted) { l.state = 'retry'; setTimeout(() => connect(l), 1500); } else l.state = 'off'; paint(); }); }
    connect(l);
  }
  const lost = l => { if (l === trainer) { S.watts = S.cadence = -1; S.kmh = 0; controlled = false; } else if (l === mill) S.kmh = 0; else S.hr = -1; };
  async function connect(l) {
    if (!l.wanted || l.busy || l.state === 'on') return; l.busy = true; if (l.state !== 'retry') l.state = 'connecting'; paint(); const d = l.dev;
    try {
      const g = await Promise.race([d.gatt.connect(), new Promise((_, no) => setTimeout(() => no(Error('no answer')), 20000))]);
      if (l === trainer) await greet(l, g); else if (l === mill) await tread(g); else await listen(g, ID.hr, ID.hrm, b => { S.hr = C.heartRate(b); S.hrAt = Date.now(); });
      if (l.dev !== d || !d.gatt.connected) throw Error('dropped');
      l.state = 'on'; l.tries = 0; note(l.label + ' ready: ' + l.name); if (l === trainer) { S.sent = ''; S.erg.restart(); tlog.connected(l.name, kind); }
    } catch (e) {
      note(l.label + ': ' + e); l.out = null; try { d.gatt.disconnect(); } catch (x) { }
      const gone = why => { if (l === trainer && S.phase === 'idle') { tlog.connected(l.name, kind); tlog.failed(why); tlog.forget(); } };
      if (e.fatal) { l.state = 'unfit'; l.wanted = false; gone('no-control'); } else if (++l.tries > (S.phase === 'idle' ? 4 : 200)) { l.state = 'failed'; l.wanted = false; gone('connect-failed'); } else { l.state = 'retry'; setTimeout(() => connect(l), Math.min(8000, 1000 * l.tries)); }
    }
    l.busy = false; paint();
  }
  const char = async (g, s, c) => { try { return await (await g.getPrimaryService(s)).getCharacteristic(c); } catch (e) { if (e.name === 'NetworkError') throw e; return null; } };
  const hear = async (c, f) => { c.addEventListener('characteristicvaluechanged', e => { const v = e.target.value; f(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)); }); await c.startNotifications(); };
  const listen = async (g, s, c, f) => { const x = await char(g, s, c); if (!x) throw Object.assign(Error('not a heart-rate strap'), { fatal: true }); await hear(x, f); };
  /* a treadmill, or else a foot pod or watch. Only listened to: nothing is ever written, so the app can't start or change the belt */
  async function tread(g) {
    const belt = await char(g, ID.ftms, ID.mill), pod = !belt && await char(g, ID.rsc, ID.stride); if (!belt && !pod) throw Object.assign(Error('not a treadmill, foot pod or watch'), { fatal: true });
    const got = k => { if (k >= 0) { S.kmh = k; S.dataAt = Date.now(); } }; await hear(belt || pod, b => got(belt ? C.beltSpeed(b) : C.podSpeed(b, cfg.podPercent))); cfg.pod = !!pod; save();
  }
  /* finds out how to talk to this trainer; the standard way goes before Wahoo's own */
  async function greet(l, g) {
    meter = C.SMART.meter(); controlled = false; const a = await char(g, ID.fec, ID.fecIn), b = a && await char(g, ID.fec, ID.fecOut);
    if (b) { kind = C.TACX; await hear(b, onTacx); l.out = a; }
    else {
      const c = await char(g, ID.ftms, ID.ctl), d = c && await char(g, ID.ftms, ID.bike);
      if (d) { kind = C.FTMS; await hear(d, v => reading(C.SMART.bikeData(v))); await hear(c, answer); l.out = c; }
      else { const w = await char(g, ID.power, ID.wahoo), m = w && await char(g, ID.power, ID.meas); if (!m) throw Object.assign(Error('no control found'), { fatal: true }); kind = C.WAHOO; await hear(m, v => reading(meter(v))); await hear(w, answer); l.out = w; }
      for (const m of C.SMART.hello(kind)) send(m);
    }
    controlled = true; note('trainer control: ' + ['Tacx', 'standard (FTMS)', 'Wahoo'][kind]);
  }
  const answer = b => { const p = C.SMART.problem(kind, b); if (p) note('trainer: ' + p); if (b.length >= 3) tlog.resistance(!p); };
  function reading(r) { if (!r || r.watts < 0) return; S.watts = r.watts; S.cadence = r.cadence === 0 && r.watts > 20 ? -1 : r.cadence; if (r.kmh >= 0) S.kmh = r.kmh; S.dataAt = Date.now(); }
  function onTacx(b) { const r = C.FEC.parse(b); if (!r) return; if (r.page === 0x19) { S.watts = r.watts; S.cadence = r.cadence; S.dataAt = Date.now(); } else if (r.page === 0x10 && r.kmh >= 0) S.kmh = r.kmh; else if (r.page === 0x47 && r.status === 0) tlog.resistance(true); else if (r.page === 0x47 && r.status < 4) { tlog.resistance(false); note('trainer: command 0x' + r.last.toString(16) + ' not accepted, ' + r.status); } }
  /* one at a time: a second write while the first is under way is refused by the browser */
  function send(m) { const c = trainer.out; if (!c) return; trainer.chain = trainer.chain.then(async () => { if (trainer.out !== c) return; try { if (c.properties.write || !c.properties.writeWithoutResponse) await c.writeValueWithResponse(m); else await c.writeValueWithoutResponse(m); } catch (e) { note('send: ' + e); S.sent = ''; } }); }

  // ---- the ride ----
  const S = { phase: 'idle', watts: -1, cadence: -1, hr: -1, kmh: 0, dataAt: 0, hrAt: 0, erg: C.erg(), sent: '', sentAt: 0, world: null, route: null, plan: null, pos: 0, scale: 1, slope: 1, feel: 1, dist: 0, moving: 0, still: 0, samples: [], message: '', manual: false, ask: false, lapAsk: 0, back: null, tickAt: 0, beat: 0, last: null, step: -1, demo: DEMO };
  const running = () => S.phase === 'idle' ? cfg.sport === 'run' : !!S.run, ready = () => S.demo || (running() ? mill.state === 'on' : trainer.state === 'on' && controlled), runs = () => [C.FREE_RUN, ...C.runPlans(cfg.run5k || 12, cfg.runNudge)], planOf = i => C.plan(...(cfg.sport === 'run' ? runs() : C.LIBRARY)[i]), chosen = () => cfg.sport === 'run' ? (cfg.run5k ? cfg.runPlan : 0) : cfg.plan, step = () => S.plan && S.plan.steps[S.plan.indexAt(S.pos)], hills = () => !!(S.world && S.plan && S.plan.steps.length === 1 && !S.plan.steps[0].erg), mass = () => cfg.kg + cfg.bike;
  // race mode: no drafting, no ghost, and a predicted finish time. The ghost comes on free rides, alone or with your group
  const race = () => !!(S.world && !S.run && cfg.race && C.race(S.world.key)), firstGhost = () => /[?&]ghost\b/.test(location.search) ? 20 : 600 + 1800 * Math.random() /* 10 to 40 minutes */, newGhost = () => { S.ghost = C.ghost(Math.random, firstGhost()); S.chaser = C.chaser(Math.random, firstGhost()); S.finishAt = -1; S.track = !S.run && onTrack() ? C.track(cfg.ftp, Math.random) : null; }, onTrack = () => !!S.world && C.onTrack(S.world.key), ghostMay = () => !practising() && hills() && !race() && !onTrack() && cfg.ghost && (group.live || group.pals.length < 9 /* it takes a place on the group server */);
  /* friends on this road: where they are now, and their watts */
  const onRoad = now => group.pals.filter(p => p.riding && p.key === S.world.key && (!p.open || Math.abs(p.d - S.world.d) < 500)).map(p => [soon(p, now), p.open /* watts are never shared: your own stand in */ ? Math.max(0, S.watts) : p.w]), soon = (p, now) => p.d + p.v * Math.min(3, Math.max(0, now - p.at) / 1000);
  /* the ghost of a friend's app, when that is the one to follow. If two apps bring one at the same moment, the lower id stays */
  const theirs = now => { const s = group.ghost; return s && !practising() && cfg.ghost && !race() && s.key === S.world.key && now - s.at < 6000 && (!S.ghost.state || S.ghost.guest || s.id < ghostId()) ? s : null; }, ghostId = () => '5117' + cfg.id.slice(0, 12);
  const target = () => S.plan ? Math.min(C.MAX_WATTS, Math.round(cfg.ftp * (step() ? S.plan.percentAt(S.pos) : 45) / 100 * S.scale)) : 0;
  function command(key, list) { const now = Date.now(); if (running() || !ready() || key === S.sent && now - S.sentAt < 10000) return; if (key !== S.sent) note('send ' + key); S.sent = key; S.sentAt = now; if (S.demo) S.goal = key[0] === 't' ? +key.slice(7) : key === 'release' ? 60 : 200; else list.forEach(send); }
  const release = () => command('release', kind === C.TACX ? [C.FEC.basicResistance(0)] : C.SMART.release(kind, mass()));
  function control() {
    const s = step();
    if (s && !s.erg) {
      const g = hills() ? Math.round(C.clamp(S.world.load(mass()) * S.feel, -5, 15) * 10) / 10 : S.slope, wind = Math.round((hills() ? S.world.wind() : C.WIND) * 100) / 100, air = ' air ' + wind, k = 'slope ' + g + air;
      command(k, kind !== C.TACX ? C.SMART.slope(kind, g, mass(), wind) : S.sent.startsWith('slope') && S.sent.endsWith(air) && S.sent !== k ? [C.FEC.slope(g)] : [C.FEC.rider(cfg.kg, cfg.bike), C.FEC.wind(wind), C.FEC.slope(g)]); S.erg.restart();
    } else { const w = S.erg.next(target(), S.cadence); if (w < 0) release(); else command('target ' + w, kind === C.TACX ? [C.FEC.targetPower(w)] : C.SMART.power(kind, w)); }
  }
  function start(bare) {
    if (S.phase !== 'idle') return;
    if (S.back) { S.demo = DEMO; openSetup('First continue your unfinished ride, or save it.'); return; }
    if (!ready()) { connectBox(bare); return; }
    if (!cfg.mine && !S.demo && cfg.sport !== 'run') { askYou(() => start(bare)); return; }
    if (!bare && !S.demo && cfg.sport === 'run' && !cfg.easy5k && !cfg.run5k) { askRunner(() => start(bare)); return; }
    if (!bare && !S.route) { closeSetup(); queued = true; return; } // no world chosen yet: the page loads the last one, then the ride starts
    S.run = cfg.sport === 'run'; S.plan = planOf(chosen()); S.world = bare ? null : S.route; if (S.world) { S.world.laps = 0; S.world.seek(S.world.finished() || onTrack() /* a race begins at the start */ ? 0 : S.world.d); }
    Object.assign(S, { pos: 0, scale: 1, slope: 1, feel: 1, dist: 0, moving: 0, still: 0, step: -1, manual: false, ask: false, lapAsk: 0, message: '', last: null, photos: [], samples: [], unsaved: [], sent: '', phase: 'armed' }); newGhost(); S.erg.restart(); release(); awake(true); closeSetup(); if (bare) showLive();
  }
  function pause(hand) { if (S.phase !== 'riding' && !(hand && S.phase === 'paused')) return; S.manual = hand; S.phase = 'paused'; if (S.world) S.world.v = 0; S.ghost.cancel(); if (S.chaser) S.chaser.cancel(); if (S.track) S.track.stop(); S.pausedAt = Date.now(); release(); flush(); }
  function change(n) { if (S.run) return; const s = step(), r = (v, k) => Math.round(v * k) / k; if (hills()) S.feel = C.clamp(r(S.feel + n * .1, 10), 0, 1); else if (s && !s.erg) S.slope = C.clamp(S.slope + n * .5, -2, 8); else S.scale = C.clamp(r(S.scale + n * .05, 100), .5, 1.3); }
  async function finish() {
    if (S.phase === 'idle') return; tlog.end(); S.sent = ''; release(); S.phase = 'idle'; S.ask = S.manual = false; S.lapAsk = 0; awake(false); if (S.route) S.route.seek(0);
    const p = S.plan, x = S.samples, demo = S.demo; S.message = ''; if (demo) { if (!DEMO) S.demo = false; S.watts = S.cadence = S.hr = -1; openSetup('Practice ride finished. Practice rides are not saved.'); return; }
    if (x.length < 10) { await rides.clearActive(); openSetup('Nothing was recorded.'); return; }
    const name = S.world ? S.world.name : p.name, ride = { start: x[0][0], name, run: S.run, plan: [p.name, p.note, p.text], ftp: S.run ? 0 : cfg.ftp, samples: x, photos: S.photos, course: S.world ? S.world.key : '' }; let ok = true; try { await flush(); await rides.add(ride); await rides.clearActive(); } catch (e) { ok = false; note('save: ' + e); }
    if (ok) strava.keep();
    const t = C.testWatts(p, x), f = Math.round(t * .95); summary(ride); openSetup(ok ? 'Ride saved on this laptop.' : 'The ride could not be stored. Download it now, before you close this page.', t > 0 ? f : 0); if (!ok) download(ride);
    else if (cfg.auto && x.length >= 120 && strava.info && strava.info.connected) strava.send(ride, t => say2('Ride saved on this laptop. ' + t));
  }
  function tick() {
    const now = Date.now(), dt = S.beat ? Math.min(3, (now - S.beat) / 1000) : 1; S.beat = now;
    if (S.demo && running()) { S.kmh = 10 + Math.sin(now / 5000); S.hr = 140; S.watts = S.cadence = -1; S.dataAt = S.hrAt = now; }
    else if (S.demo) { if (!S.world) S.kmh = 28 + Math.max(0, S.watts) / 50; S.goal = S.goal || 200; S.sim = (S.sim || 0) + ((S.goal || 200) - (S.sim || 0)) * .5; S.watts = Math.max(1, Math.round(S.sim + 6 * Math.sin(now / 1400))); S.cadence = 85; S.hr = 125; S.dataAt = S.hrAt = now; }
    if (now - S.dataAt > 4000) { S.watts = S.cadence = -1; S.kmh = 0; } if (now - S.hrAt > 5000) S.hr = -1;
    const go = running() ? S.kmh > .3 : S.watts > 0;
    if (S.phase === 'armed' && go) { S.phase = 'riding'; S.still = 0; rides.begin({ name: S.world ? S.world.name : S.plan.name, course: S.world ? S.world.key : '', free: !S.world, run: S.run, plan: [S.plan.name, S.plan.note, S.plan.text], ftp: cfg.ftp }); }
    else if (S.phase === 'paused') { if (!S.manual && go) { S.phase = 'riding'; S.still = 0; S.erg.restart(); S.message = ''; } else { release(); if (now - S.pausedAt > 30 * 60e3) finish(); } }
    if (S.phase === 'riding') { S.still = go ? 0 : S.still + 1; if (S.still >= 4 && !(!S.run && hills() && S.watts >= 0 && S.world.v > .8)) pause(false); else ride(now, dt); }
    paintLive(); group.tell(); online.look();
  }
  /* metres to the nearest moving rider ahead on this road, 0 when there is none */
  function ahead(now) { const w = S.world; let best = S.track ? S.track.ahead(w) : 0; for (const p of group.pals) { if (!p.riding || p.v < 2 || p.key !== w.key) continue; const g = w.wheel(p.d, p.v, (now - p.at) / 1000, (now - S.tickAt) / 1000); if (g && (!best || g < best)) best = g; } return best; }
  function ride(now, dt) {
    const i = S.plan.indexAt(S.pos), w = S.world; if (i !== S.step) { if (S.step >= 0) beep(1); if (i < 0) S.message = S.run ? 'Workout complete. Slow the belt down, then press Finish.' : 'Workout complete. Spin easy, then press Finish.'; S.step = i; }
    if (S.run) { // the belt moves you. A runner is on a moving belt: at the finish just go on
      if (w) { const from = w.d, was = w.finished(); if (!w.began) w.began = now - Math.round(dt * 1000); w.run(dt, S.kmh); S.dist += w.d - from; if (!was && w.finished()) { beep(1); board.lap(w, now, S.samples); w.again(); }
        const news = S.chaser.step(w, dt, hills() && cfg.pacer && !practising()); if (news) { note('chaser ' + news + ' (' + S.chaser.kmh + ' km/h)'); if (news === 'coming' || news === 'won') beep(1); } } else S.dist += S.kmh / 3.6 * dt;
      S.tickAt = now; record(now, S.kmh, w && hills() ? +w.height().toFixed(2) : null); return;
    }
    if (!w) { control(); S.dist += Math.max(0, S.kmh) / 3.6 * dt; S.tickAt = now; record(now, Math.max(0, S.kmh), null); return; }
    w.follow(cfg.draft && !race() ? ahead(now) : 0); control(); if (S.lapAsk > 0) S.lapAsk--; const from = w.d, was = w.finished(), speed = w.v; if (!w.began) w.began = now - Math.round(dt * 1000); w.ride(dt, S.watts, mass()); S.dist += w.d - from; let kmh = w.v * 3.6;
    const s0 = theirs(now); if (!s0) S.ghost.unfollow(); S.ghost.ftp = cfg.ftp; const news = s0 ? S.ghost.follow(w, dt, S.watts, s0.state, s0.left, soon(s0, now), s0.v, s0.w, hills()) : S.ghost.step(w, dt, S.watts, mass(), ghostMay(), onRoad(now)); if (news) { note('ghost ' + news + ' (' + S.ghost.watts + ' W)'); if (news === 'coming' || news === 'won') beep(1); }
    if (S.track) { const t = S.track.step(w, dt, mass(), hills(), cfg.draft); if (t) { note('track ' + t); if (t === 'gun') beep(1); } }
    if (!race() || w.clock < 120) S.finishAt = -1; else if (S.finishAt < 0 || S.moving % 10 === 0) { const rest = w.toFinish(Math.round(w.work / w.clock), mass()); S.finishAt = rest < 0 ? -1 : Math.round(Math.max(w.clock, (now - w.began) / 1000)) + rest; }
    if (!was && w.finished()) { beep(1); board.lap(w, now, S.samples.concat([[now, Math.max(0, S.watts), S.cadence, 0, 0, S.hr]])); /* a route that ends where it starts: the next lap is already under way while we ask, for 30 s of riding */
      if (hills() && w.loop && !S.track) { w.again(); w.v = speed; kmh = speed * 3.6; S.lapAsk = 30; } else if (hills()) { S.ask = true; pause(true); } else w.again(); }
    S.tickAt = now; record(now, kmh, hills() || S.ask ? +w.height().toFixed(2) : null);
  }
  /* one second of the ride goes into the recording */
  function record(now, kmh, height) {
    if (!S.demo && !S.run) tlog.second(S.watts, S.cadence, S.kmh);
    const s = [now, Math.max(0, S.watts), S.cadence, +kmh.toFixed(2), +S.dist.toFixed(1), S.hr, target(), Math.min(S.pos, S.plan.total), height];
    S.samples.push(s); if (!S.demo) { S.unsaved.push(s); if (S.unsaved.length >= 5) flush(); }
    S.moving++; if (S.pos < S.plan.total) S.pos++; const t = step(); if (t && S.plan.steps.length > 1) { const l = t.start + t.seconds - S.pos; if (l <= 3 && l >= 1) beep(0); else if (l === 10 && t.run && t !== S.plan.steps[S.plan.steps.length - 1]) beep(1); }
  }
  let ac; function beep(big) { if (!cfg.beeps) return; try { ac = ac || new AudioContext(); ac.resume(); const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime, l = big ? .3 : .09; o.frequency.value = big ? 990 : 740; g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + l); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + l); } catch (e) { } }
  let lock = null; async function awake(on) { try { if (on && !lock && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => lock = null); } else if (!on && lock) await lock.release(); } catch (e) { note('screen lock: ' + e); } }
  document.addEventListener('visibilitychange', () => { if (S.phase !== 'idle') awake(true); });
  /* a new version has arrived while this page was opening: open that one, once, unless somebody is already using the page. Never during a ride */
  let touched = false; for (const e of ['pointerdown', 'keydown', 'input']) addEventListener(e, () => touched = true, true); const hadHelper = 'serviceWorker' in navigator && !!navigator.serviceWorker.controller;
  /* at opening, while the newest version is looked for and fetched (10 s at most), nothing can be connected, so nobody rides a day-old page. Without internet it opens at once */
  let updating = hadHelper && navigator.onLine && !window.__stay; const WAIT = 'Getting the newest version…';
  const settle = () => { if (!updating) return; updating = false; const m = $id('s-msg'); if (m && m.textContent.startsWith(WAIT)) say2(''); };
  function renew() {
    if (!hadHelper || touched || document.hidden || window.__stay || S.phase !== 'idle' || trainer.state !== 'off' || strap.state !== 'off' || mill.state !== 'off' || document.querySelector('dialog[open]')) return;
    try { if (Date.now() - (+sessionStorage.getItem('renewed') || 0) < 6e5) return; sessionStorage.setItem('renewed', Date.now()); } catch (e) { return; }
    location.reload();
  }
  /* the Update button: "fresh" is true once a newer version than this page is stored on this laptop */
  let fresh = false, helper = null; const showNew = () => { $id('s-new').hidden = !fresh || S.phase !== 'idle'; };
  async function look() {
    const b = $id('s-up'), t = $id('s-upt'); if (b.disabled) return; if (S.phase !== 'idle') { t.textContent = 'Finish your ride first.'; return; } b.disabled = true; t.textContent = 'Looking…';
    try {
      if (!helper) throw Error('no helper'); if (!fresh) await helper.update(); const w = helper.installing || helper.waiting;
      if (w && !fresh) { t.textContent = 'Getting the new version…'; await new Promise((ok, no) => { const f = () => w.state === 'activated' ? ok() : w.state === 'redundant' && no(Error('not stored')); w.addEventListener('statechange', f); f(); }); fresh = true; }
      t.textContent = fresh ? '' : 'You have the newest version.'; showNew(); if (fresh) $id('s-new').scrollIntoView({ block: 'center' });
    } catch (e) { note('update: ' + e); t.textContent = 'Could not look for a new version. Check that this laptop is online.'; }
    b.disabled = false;
  }
  /* listening from the start: on a slow computer the new version can be there before register() below has answered */
  let first = !hadHelper; const arrived = () => { showNew(); renew(); settle(); /* a page in use stays: pressing Connect opens the new one */ }; // the very first helper brings nothing new
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('controllerchange', () => { if (first) { first = false; return; } fresh = true; if (document.readyState === 'loading') addEventListener('DOMContentLoaded', () => setTimeout(arrived, 0)); else arrived(); });
  addEventListener('beforeunload', e => { if (S.phase !== 'idle' && !S.demo) { flush(); e.preventDefault(); } });

  // ---- rides kept on this laptop ----
  const rides = (() => {
    let dbp; const open = () => dbp = dbp || new Promise((ok, no) => { const q = indexedDB.open('biketrainer', 1); q.onupgradeneeded = () => { q.result.createObjectStore('rides', { keyPath: 'start' }); q.result.createObjectStore('active', { autoIncrement: true }); }; q.onsuccess = () => ok(q.result); q.onerror = () => { dbp = null; no(q.error); }; });
    const run = async (st, mode, f) => { const t = (await open()).transaction(st, mode), q = f(t.objectStore(st)); return new Promise((ok, no) => { t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); };
    return { all: () => run('rides', 'readonly', o => o.getAll()), add: r => run('rides', 'readwrite', o => o.put(r)), remove: k => run('rides', 'readwrite', o => o.delete(k)), begin(h) { if (!S.demo) run('active', 'readwrite', o => { o.clear(); return o.add(h); }).catch(bad); }, more: s => run('active', 'readwrite', o => o.add(s)), clearActive: () => run('active', 'readwrite', o => o.clear()), active: () => run('active', 'readonly', o => o.getAll()) };
  })();
  const bad = e => { note('storage: ' + e); S.message = 'This laptop is not storing the ride. Keep this page open until you have finished.'; };
  async function flush() { const l = S.unsaved || []; if (!l.length || S.demo) return; S.unsaved = []; try { await rides.more(l); if (S.world) await rides.more({ place: S.world.place() }); } catch (e) { S.unsaved = l.concat(S.unsaved); bad(e); } }
  /* a ride left behind by a crash or a closed page */
  async function rescue() {
    try {
      const a = await rides.active(); if (!a.length) return; const s = a.slice(1).filter(Array.isArray).flat(), p = a.filter(x => x.place).pop(); if (s.length < 10) return rides.clearActive();
      S.back = { head: a[0], samples: s, place: p && p.place, photos: a.filter(x => x.photo).map(x => x.photo) };
    } catch (e) { note('rescue: ' + e); }
  }
  function offerBack() { const b = S.back, e = $id('s-back'); if (!e) return; e.hidden = !b; if (!b) return; const m = C.summary(b.samples); $id('s-bt').textContent = 'Your last ride was cut short: ' + b.head.name + ', ' + (m.distM / 1000).toFixed(1) + ' km, ' + C.hms(m.movingS) + '.' + (b.place ? ' Continue takes you back to the same place.' : ''); $id('s-bc').hidden = !b.place && !b.head.free; }
  async function saveBack() { const b = S.back; if (!b) return; tlog.end(); try { await rides.add(Object.assign({ start: b.samples[0][0], samples: b.samples, photos: b.photos }, b.head)); await rides.clearActive(); S.back = null; if (S.route) $id('pick').dispatchEvent(new Event('change')); offerBack(); openSetup('Ride saved on this laptop.'); strava.keep(); } catch (e) { bad(e); say2('The ride could not be saved. ' + e.message); } }
  /* back on the road where the ride stopped; the recording goes on in the same ride */
  async function goBack() {
    const b = S.back; if (!b || S.phase !== 'idle' || b.busy) return; setSport(b.head.run ? 'run' : 'ride'); if (!ready()) return say2('Connect your ' + (b.head.run ? 'treadmill' : 'trainer') + ' first, then press Continue.'); b.busy = true;
    if (b.head.free) { resume(b, null); showLive(); return; }
    try {
      const key = b.place[6], base = s => s.replace(/\.\d+$/, ''); if (!S.route || S.route.key !== key) { const q = $id('pick'), has = [...q.options].some(o => o.value === key), pick = has ? key : base(key); say2('Opening the route…'); q.value = pick; if (q.value !== pick) throw Error('That route is no longer on this laptop. You can still save the ride.'); q.dispatchEvent(new Event('change')); for (let i = 0; !(S.route && S.route.key === key); i++) { if (S.route && base(S.route.key) === pick) throw Error('That route has changed since you rode it. You can still save the ride.'); if (i > 300) throw Error('The route did not open. Try again.'); await new Promise(k => setTimeout(k, 200)); } }
      resume(b, S.route); note('back at ' + Math.round(S.world.d) + ' m');
    } catch (e) { b.busy = false; say2(e.message); }
  }
  function resume(b, world) {
    const last = b.samples[b.samples.length - 1]; S.demo = DEMO; S.run = !!b.head.run; S.plan = C.plan(...b.head.plan); S.world = world; if (world) world.restore(b.place); const pos = Math.min(last[7] + 1, S.plan.total);
    Object.assign(S, { pos, scale: 1, slope: 1, feel: 1, dist: last[4], moving: b.samples.length, still: 0, step: S.plan.indexAt(pos), manual: false, ask: false, lapAsk: 0, message: '', last: null, photos: b.photos, samples: b.samples, unsaved: [], sent: '', phase: 'paused', pausedAt: Date.now(), back: null }); newGhost();
    if (world && world.finished()) { if (hills()) S.ask = S.manual = true; else world.again(); } S.erg.restart(); release(); awake(true); offerBack(); say2(''); closeSetup();
  }
  const when = t => new Date(t).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  function download(r) {
    const d = new Date(r.start), p = n => String(n).padStart(2, '0'), a = document.createElement('a'), url = URL.createObjectURL(new Blob([C.fit(r, -d.getTimezoneOffset() * 60)], { type: 'application/octet-stream' }));
    a.href = url; a.download = r.name.replace(/[^\p{L}\p{N} ._-]/gu, '') + ' ' + d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + '.' + p(d.getMinutes()) + '.fit'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60e3);
  }

  // ---- riding with friends: once a second your place goes to the small server, and the others' come back ----
  /* open roads: everybody riding this route, on a bicycle and on a real trainer, over one socket to live/worker.js. Only between Start and Finish, and only after the rider has been told. False when it isn't delivering */
  const LIVE = window.__live || (HOME() ? 'wss://live.gpxrideworld.com/live' : '');
  const shared = () => !!LIVE && S.phase !== 'idle' && !!S.world && !S.run && !S.demo && !/^(pack-|own)/.test(S.world.key); // a route of your own stays private
  function unsee() { if (group.live) { group.live = false; group.pals = []; group.dots = []; group.ghost = null; group.goAt = 0; group.go = false; showGroup(); } }
  function hangUp() { const w = group.ws; group.ws = null; if (w) w.close(); unsee(); }
  /* how many are riding or running now, for the home page: asked once a minute, and only while it is looked at */
  const online = { at: 0, async look() { if (!LIVE || panel.hidden || document.hidden || Date.now() - this.at < 60e3) return; this.at = Date.now(); let n = 0; try { n = (await (await fetch(LIVE.replace(/^ws/, 'http').replace(/\/live$/, '/online'), { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' })).json()).online | 0; } catch (e) { } const l = $id('s-online'); if (l) { l.hidden = n < 1; l.textContent = 'Athletes online: ' + n; } } };
  function socket() { // the open socket, or a new one
    if (group.ws) return Promise.resolve(group.ws);
    return new Promise((ok, no) => { const w = new WebSocket(LIVE), t = setTimeout(() => { w.close(); no(Error('timeout')); }, 3000); w.onopen = () => { clearTimeout(t); group.ws = w; ok(w); }; w.onerror = w.onclose = () => { clearTimeout(t); if (group.ws === w) group.ws = null; no(Error('closed')); }; });
  }
  const ask = (w, m) => new Promise((ok, no) => { const t = setTimeout(() => { w.close(); no(Error('timeout')); }, 3000); w.onmessage = e => { clearTimeout(t); ok(JSON.parse(e.data)); }; w.onclose = () => { clearTimeout(t); if (group.ws === w) group.ws = null; no(Error('closed')); }; w.send(JSON.stringify(m)); });
  const group = { status: '', pals: [], ghost: null, dots: [], live: false, ws: null, down: 0, pinged: 0, go: false, goAt: 0, busy: false, fails: 0, next: 0, trip: 0,
    async roads(now) {
      if (!LIVE || S.phase === 'idle' || S.demo || now < this.down) { hangUp(); return false; }
      if (cfg.visible && !cfg.told && shared()) { hangUp(); return false; } // nothing at all until the rider has been told
      if (!cfg.visible || !shared()) { // unseen, running or on a route of your own: only counted
        unsee(); if (now - this.pinged < 8000) return false; this.busy = true;
        try { const j = await ask(await socket(), { here: true }); this.pinged = now; if (j.off) { this.down = now + 300e3; hangUp(); } } catch (e) { hangUp(); this.down = now + 30e3; } finally { this.busy = false; }
        return false;
      }
      this.busy = true; this.pinged = 0;
      try {
        const w = await socket(), world = S.world, on = S.phase === 'riding', g = S.ghost;
        const me = { id: cfg.id, name: cfg.name || 'Rider', kit: cfg.kit, key: world.key, d: Math.round((world.d + (on ? world.v * Math.max(0, Math.min(1.5, (Date.now() - S.tickAt + Math.min(1000, this.trip) / 2) / 1000)) : 0)) * 10) / 10, v: on ? Math.round(world.v * 100) / 100 : 0, lap: world.laps, w: on && S.watts > 0 ? 1 : 0, riding: on };
        if (on && g && g.state && !g.guest) me.ghost = { d: Math.round((g.d() + g.v() * Math.min(3, (Date.now() - S.tickAt) / 1000)) * 10) / 10, v: Math.round(g.v() * 100) / 100, state: g.state, left: Math.max(0, Math.ceil(g.left)), w: Math.round(g.watts) };
        if (this.go) { me.go = true; this.go = false; }
        const sent = Date.now(), j = await ask(w, me); if (j.slow) return this.live;
        this.trip = Date.now() - sent;
        if (j.off) { this.down = now + 300e3; hangUp(); return false; }
        if (!cfg.visible || !shared()) { hangUp(); return false; }
        const at = p => sent + this.trip / 2 - (p.age || 0) * 1000;
        this.pals = j.riders.slice(0, 10).filter(p => Number.isFinite(p.d) && Number.isFinite(p.v)).map(p => ({ id: String(p.id), name: String(p.name || 'Rider'), kit: p.kit, key: p.key, d: p.d, v: p.v, lap: p.lap | 0, w: p.w ? 1 : 0, riding: !!p.riding, open: true, at: at(p) }));
        this.dots = (j.dots || []).slice(0, 100).filter(Number.isFinite);
        this.ghost = j.ghost ? Object.assign({}, j.ghost, { at: at(j.ghost) }) : null;
        this.goAt = Number.isFinite(j.go) ? Date.now() + j.go * 1000 : 0; this.live = true; this.fails = 0; this.status = '';
        return true;
      } catch (e) { if (this.live) note('open roads: ' + e); hangUp(); this.down = now + 30e3; return false; }
      finally { this.busy = false; showGroup(); }
    },
    /* others waiting where you are, before you set off */
    waiting() { return this.live && S.phase === 'armed' && this.pals.some(p => !p.riding && Math.abs(p.d - S.world.d) < 50); },
    async tell() {
      const now = Date.now(); if (this.busy) return; if (await this.roads(now)) return; const link = cfg.visible ? cfg.group : ''; if (!link || running() /* no group while running */ || now < this.next) return; this.busy = true; const w = S.phase === 'idle' ? S.route : S.world, on = S.phase === 'riding';
      const lead = on && w ? Math.max(0, Math.min(1.5, (now - S.tickAt + Math.min(1000, this.trip) / 2) / 1000)) : 0; // your place as it will be when it reaches the server
      const me = { id: cfg.id, name: cfg.name || 'Rider', kit: cfg.kit, key: w ? w.key : '', d: w ? Math.round((w.d + w.v * lead) * 10) / 10 : 0, v: on && w ? Math.round(w.v * 100) / 100 : 0, lap: w ? w.laps : 0, w: on ? Math.max(0, S.watts) : 0, riding: on };
      try {
        const send = async me => { const c = new AbortController(), t = setTimeout(() => c.abort(), 4500), r = await fetch(link, { method: 'POST', body: JSON.stringify(me), headers: { 'Content-Type': 'text/plain' }, signal: c.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error' }); clearTimeout(t); return r; }, sent = Date.now(), r = await send(me);
        if (r.status === 503) throw Error('full'); if (!r.ok) throw Error('answer ' + r.status); const j = await r.json(); if (cfg.group !== link) return;
        this.trip = Date.now() - sent; const then = sent + this.trip / 2; // when the server worked out the ages: about half way through
        const all = j.riders.slice(0, 9).filter(p => Number.isFinite(p.d) && Number.isFinite(p.v)).map(p => ({ id: String(p.id), name: String(p.name || 'Rider'), kit: p.kit, key: p.key, d: p.d, v: p.v, lap: p.lap | 0, w: p.w | 0, riding: !!p.riding, at: then - (p.age || 0) * 1000 }));
        /* the ghost travels as one more rider, with its state and seconds left in the outfit: ghost.2.85 */
        this.ghost = null; this.pals = all.filter(p => { const m = /^ghost\.([123])\.(\d+)$/.exec(p.kit); if (m && p.id !== ghostId() && p.riding && (!this.ghost || p.id < this.ghost.id)) this.ghost = Object.assign(p, { state: +m[1], left: +m[2] }); return !m; }); this.fails = 0; this.status = this.pals.length ? 'Connected' : 'Connected. Nobody else is here yet.';
        const g = S.ghost; if (S.phase === 'riding' && g && g.state && !g.guest && this.pals.some(p => p.riding && p.key === S.world.key)) await send({ id: ghostId(), name: 'Silvio', kit: 'ghost.' + g.state + '.' + Math.max(0, Math.ceil(g.left)), key: S.world.key, d: Math.round((g.d() + g.v() * Math.min(3, (Date.now() - S.tickAt) / 1000)) * 10) / 10, v: Math.round(g.v() * 100) / 100, lap: S.world.laps, w: g.watts, riding: true });
      } catch (e) { const full = e.message === 'full'; if (++this.fails === 1) note('group: ' + e); if (full || this.fails >= 3) { this.status = full ? 'This group is full (10 riders)' : "Can't reach the group server"; this.pals = []; this.next = Date.now() + 4000; } }
      finally { this.busy = false; showGroup(); }
    } };

  // ---- the leaderboard: your best laps are kept here. Everybody's is on the Pi (server/ride_world.py): every rider's best lap of every course goes there, the ones ridden before too, until they turn it off ----
  const WORLD = window.__world || (HOME() ? 'https://homepi.tail8d2acd.ts.net:8443/world' : ''); // a test or a copy of the page has none
  const worldPost = b => fetch(WORLD, { method: 'POST', body: JSON.stringify(b), headers: { 'Content-Type': 'text/plain' }, signal: AbortSignal.timeout(8000), cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error' });
  const secret = () => { if (!cfg.worldId) { cfg.worldId = Array.from(rnd(16), b => b.toString(16).padStart(2, '0')).join(''); save(); } return cfg.worldId; }; // only this laptop and the Pi see it, so nobody else can change your row
  const onBoard = () => cfg.world !== 'no', publicName = () => cfg.name.trim() || 'Rider ' + (parseInt(secret().slice(0, 6), 16) % 900 + 100); // your own name, or a made-up one
  const lapFor = (key, l) => Object.assign({ key, id: secret(), name: publicName() }, l && { secs: l.secs, len: l.len, w: l.w, at: l.at });
  const world = {
    busy: false,
    best: () => Object.keys(laps).filter(k => board.has(k) && laps[k].length).map(k => [k, laps[k][0]]),
    share(yes) { cfg.world = yes ? 'yes' : 'no'; cfg.worldSent = {}; cfg.worldLeave = !yes && !!cfg.worldId; save(); if ($id('s-world')) { $id('s-world').checked = yes; $id('s-as').dispatchEvent(new Event('name')); } this.send(); },
    async send() { // what the Pi hasn't had: a best lap or a new name, or that you want to come off
      if (this.busy || !WORLD) return; this.busy = true;
      try {
        if (cfg.worldLeave) { if (!(await worldPost({ id: secret(), remove: true })).ok) return; cfg.worldLeave = false; save(); }
        for (const [k, l] of this.best()) {
          const mark = l.secs + ' ' + publicName(); if (!onBoard()) return; if ((cfg.worldSent || {})[k] === mark) continue;
          const r = await worldPost(lapFor(k, l)); if (r.status === 409) continue; /* an older course, or one the Pi hasn't heard of yet */ if (!r.ok && r.status !== 400) return;
          cfg.worldSent = Object.assign({}, cfg.worldSent, { [k]: mark }); save();
        }
      } catch (e) { note('world board: ' + e); } finally { this.busy = false; }
    } };
  const board = { now: null, asked: 0, has: key => key !== 'own' && !key.startsWith('pack-') && !key.startsWith('own-') && !key.startsWith('run-'),
    shared: key => !running() && board.has(key), // every course that comes with the app has a shared leaderboard; imported routes stay on this laptop
    key: () => (running() ? 'run-' : '') /* runs have their own lists, never the group's */ + (S.route && S.route.key === 'own' ? 'own-' + Math.round(S.route.length) : S.route ? S.route.key : ''),
    lap(w, now, samples) { const began = w.began, l = w.lap(now); S.last = null; if (!l || S.demo) return; const r = { name: cfg.name || 'Rider', kit: cfg.kit, kmh: Math.round(l.len / l.secs * 360) / 100, secs: l.secs, moving: l.moving, len: l.len, w: l.w, at: Math.round(Date.now() / 1000) }, k = this.key(); S.last = r; laps[k] = (laps[k] || []).concat(r).sort((a, b) => b.kmh - a.kmh).slice(0, 10); write('laps', laps); note('lap ' + k + ' ' + r.secs + ' s'); lapLog.add(k, w.key, r, C.lapFigures(samples, began)); this.look(w.key); },
    async look(key) {
      lapLog.send(); world.send(); const k = this.key(), mine = laps[k] || [], n = ++this.asked; if (!WORLD || !this.shared(key)) { this.now = { key, top: mine }; return; }
      const yes = onBoard(); this.now = { key, shared: true, top: [], note: 'Loading…' }; let r;
      try {
        let q = await worldPost(yes ? lapFor(key, mine[0]) : { key }); if (q.status === 400 && yes) q = await worldPost({ key }); /* a lap it won't take: still show the list */
        if (q.status === 404) throw Error('The Pi needs its newer server for the shared leaderboard. Your own best laps:'); if (q.status === 409) throw Error('The Pi doesn\'t know this course yet. Your own best laps:'); if (!q.ok) throw Error('The Pi could not show the leaderboard. Your own best laps:'); r = { key, shared: true, top: (await q.json()).top };
      } catch (e) { note('board: ' + e); r = { key, top: mine, note: /^The Pi/.test(e.message) ? e.message : "Can't reach the shared leaderboard. Your own best laps:" }; }
      r.join = !yes; r.as = yes ? publicName() : ''; if (n === this.asked) this.now = r;
    } };

  // ---- a summary of every finished lap, kept here. The group's Pi gets a copy without heart rate or weights, and one it can't take yet waits ----
  const lapLog = {
    busy: false,
    add(k, key, r, f) {
      const some = (o, n) => { for (const x of n) if (f[x] >= 0) o[x] = f[x]; return o; };
      const lap = Object.assign({ key: k }, r, { trainer: tlog.trainerName(), app: 'web ' + (window.BUILD || '') });
      write('laplog', { list: (read('laplog').list || []).concat(some(Object.assign({ kg: cfg.kg, bike: cfg.bike }, lap), ['w5', 'w20', 'hr', 'cad'])).slice(-500) });
      if (!cfg.group || !board.shared(key)) return;
      write('lapout', { list: (read('lapout').list || []).filter(q => q.to === cfg.group).concat({ to: cfg.group, lap: some(Object.assign({ id: cfg.id }, lap), ['w5', 'w20', 'cad']) }).slice(-100) });
    },
    async send() {
      if (this.busy) return; this.busy = true;
      try {
        for (let l; (l = read('lapout').list) && l.length;) {
          const r = await fetch(l[0].to.replace('/r/', '/lap/'), { method: 'POST', body: JSON.stringify(l[0].lap), headers: { 'Content-Type': 'text/plain' }, signal: AbortSignal.timeout(8000), cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error' });
          if (!r.ok && ![400, 403, 413].includes(r.status)) break; // 404: the Pi has not been updated yet
          write('lapout', { list: (read('lapout').list || []).slice(1) });
        }
      } catch (e) { note('lap summary: ' + e); } finally { this.busy = false; }
    }
  };
  lapLog.send();

  /* "Delete my data": the leaderboard goes off first, so nothing is sent again while the Pi forgets this laptop */
  async function forget() {
    const was = cfg.world, to = [...new Set([WORLD && WORLD.replace(/\/world$/, '/forget'), cfg.group && cfg.group.replace(/\/r\/.*$/, '/forget')].filter(Boolean))];
    cfg.world = 'no'; save(); write('lapout', {});
    try {
      for (const u of to) { const r = await fetch(u, { method: 'POST', body: JSON.stringify({ id: cfg.id || undefined, world: cfg.worldId || undefined, rider: cfg.rider || undefined }), headers: { 'Content-Type': 'text/plain' }, signal: AbortSignal.timeout(20000), cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error' }); if (!r.ok) throw Error('answered ' + r.status); }
    } catch (e) { note('forget: ' + e); cfg.world = was; save(); return false; }
    cfg.worldLeave = false; cfg.worldSent = {}; cfg.rider = ''; save(); return true;
  }

  // ---- Strava: the Pi holds the key and passes each ride on ----
  const PI = window.__strava || (HOME() ? 'https://homepi.tail8d2acd.ts.net:8443/strava' : ''); // a copy of the page goes by the group link
  const CLOUD = window.__cloud || (HOME() ? 'https://live.gpxrideworld.com/account' : ''); // the shared history (live/account.js)
  const sharing = () => cfg.historyV === 2 || cfg.history === 'no' ? cfg.history : undefined; // a yes given before devices shared it is asked again
  const lapTimes = () => Object.values(read('laps')).flat().concat(read('laplog').list || []).map(l => l.at);
  const leftShared = () => { delete cfg.cloud; delete cfg.cloudDrop; save(); write('cloud', {}); };
  /* the rides saved here as record() gives them, oldest first, and what the shared history adds or takes away */
  async function sharedRides() {
    const at = lapTimes(), saved = (await rides.all()).sort((a, b) => a.start - b.start), mine = saved.map(r => C.record(r, at));
    const h = C.shared(mine, read('cloud')); h.others = h.others.filter(o => !(cfg.cloudDrop || []).some(d => d.m === o.m && d.secs === o.secs && d.run === o.run)); // deleted here, not yet sent
    return Object.assign({ saved, mine }, h);
  }
  async function cloud(what, body) {
    const r = await fetch(CLOUD + '/' + what, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'text/plain' }, signal: AbortSignal.timeout(20000), cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error' });
    const j = await r.json(); if (!r.ok) throw Object.assign(Error(j.error || 'answered ' + r.status), { status: r.status }); return j;
  }
  const strava = { info: null, note: '', busy: false,
    async ask(o) {
      const to = [PI, cfg.group && cfg.group.replace('/r/', '/strava/')].filter(Boolean); // the second is for a Pi not updated yet
      if (!to.length) throw Error('Join your group first. Strava goes through the same Pi.'); if (!cfg.rider) { cfg.rider = Array.from(rnd(16), b => b.toString(16).padStart(2, '0')).join(''); save(); }
      const c = new AbortController(), t = setTimeout(() => c.abort(), 90e3); let r, j;
      try { for (const u of to) { r = await fetch(u, { method: 'POST', body: JSON.stringify(Object.assign({ rider: cfg.rider }, o)), headers: { 'Content-Type': 'text/plain' }, signal: c.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error' }); j = await r.json(); if (r.status !== 404 || j.error !== 'not found') break; } } catch (e) { note('strava: ' + e); throw Error("Can't reach the Pi. Is it on?"); } finally { clearTimeout(t); }
      if (!r.ok) throw Error(j.error === 'not found' ? "Strava sign-in isn't ready yet. Try again later." : j.error || 'The Pi answered ' + r.status); return j;
    },
    /* a laptop that never tried Strava has nothing to ask about */
    async look() { if (!PI && !cfg.group) { this.info = null; this.note = ''; return paintStrava(); } if (!cfg.rider) { this.info = { connected: false }; this.note = ''; return paintStrava(); } try { this.info = await this.ask({ do: 'info' }); this.note = ''; } catch (e) { this.info = null; this.note = e.message; } paintStrava(); this.keep(); },
    /* the ride record kept under the rider's Strava ID, only after their yes (server/ride_history.py). It is filled from the
       rides saved here; the same rides sent again add nothing. One request at a time; a failure is tried again next time */
    chain: Promise.resolve(),
    keep() {
      this.chain = this.chain.then(async () => {
        const i = this.info; if (!i || !i.connected || !i.history) return;
        if (cfg.historyOff) { await this.ask({ do: 'history_off' }); delete cfg.historyOff; save(); }
        if (cfg.history !== 'yes') return;
        const at = lapTimes();
        const l = (await rides.all()).sort((a, b) => a.start - b.start).map(r => C.record(r, at)).filter(Boolean).slice(-2000);
        if (l.length && cfg.history === 'yes') await this.ask({ do: 'history', rides: l });
      }).catch(e => note('ride record: ' + e.message));
      return this.share();
    },
    /* one history for all the rider's devices. The first time, the Pi vouches for this device; after that it isn't needed */
    share() {
      return this.chain = this.chain.then(async () => {
        if (!CLOUD || sharing() !== 'yes') return;
        if (!cfg.cloud) {
          const i = this.info; if (!i || !i.connected || !i.history) return;
          cfg.cloud = (await cloud('join', { pass: (await this.ask({ do: 'cloud_pass' })).pass })).key; save();
        }
        const h = await sharedRides(), drop = (cfg.cloudDrop || []).slice();
        const j = await cloud('sync', { key: cfg.cloud, add: h.mine.filter((o, n) => o && !h.gone[n]).slice(-2000), remove: drop });
        if (cfg.history !== 'yes' || !cfg.cloud) return; // answered otherwise meanwhile
        write('cloud', { rides: j.rides, removed: j.removed }); cfg.cloudDrop = (cfg.cloudDrop || []).slice(drop.length); save(); showRides();
      }).catch(e => { if (e.status === 401) { leftShared(); delete cfg.historyV; save(); paintStrava(); } note('shared history: ' + e.message); }); // erased elsewhere: ask, never put it back unasked
    },
    /* the rider's own answer; turning it off after a yes also deletes what the server keeps */
    choose(yes) { if (yes) delete cfg.historyOff; else if (cfg.history === 'yes') cfg.historyOff = true; cfg.history = yes ? 'yes' : 'no'; cfg.historyV = 2; if (!yes && cfg.cloud) { cloud('delete', { key: cfg.cloud }).catch(e => note('shared history: ' + e.message)); leftShared(); } save(); paintStrava(); showRides(); return this.keep(); },
    async connect() {
      if (S.phase !== 'idle') return; if (window.movedTo) { this.note = 'Strava sign-in is now at ' + window.movedTo + '. Move there first (top of this page), then connect.'; return paintStrava(); } try { const i = await this.ask({ do: 'info' }), state = Array.from(rnd(12), b => b.toString(16).padStart(2, '0')).join(''); write('oauth', { state });
        location.assign('https://www.strava.com/oauth/authorize?' + new URLSearchParams({ client_id: i.client, response_type: 'code', redirect_uri: location.origin + location.pathname, approval_prompt: 'auto', scope: 'read,activity:write', state })); } catch (e) { this.note = e.message; paintStrava(); }
    },
    /* back from Strava's page: the address holds a one-time code */
    async back(q) {
      const want = read('oauth').state; write('oauth', {}); if (!want || q.get('state') !== want) return; if (q.get('error') || !q.get('code')) return say2('Strava was not connected.'); if (!(q.get('scope') || '').includes('activity:write')) return say2('Strava was not connected. Leave the box about uploading activities ticked.');
      say2('Connecting Strava…'); try { this.info = await this.ask({ do: 'connect', code: q.get('code') }); say2('Strava is connected' + (this.info.name ? ' as ' + this.info.name : '') + '.'); } catch (e) { say2(e.message); } paintStrava();
    },
    async send(r, tell) {
      if (this.busy) return tell('Another ride is on its way. Try again in a moment.'); this.busy = true; tell('Sending to Strava…');
      try {
        const f = C.fit(r, -new Date(r.start).getTimezoneOffset() * 60); let s = ''; for (let i = 0; i < f.length; i += 8192) s += String.fromCharCode(...f.subarray(i, i + 8192));
        let j = await this.ask({ do: 'upload', start: r.start, name: 'GPX Ride World - ' + (r.plan[0] === 'Free ride' || r.plan[0] === r.name ? r.name : r.name + ': ' + r.plan[0]), fit: btoa(s) });
        for (let i = 0; !j.activity && i < 30; i++) { await new Promise(k => setTimeout(k, 2000)); j = await this.ask({ do: 'check', upload: j.upload }); }
        if (!j.activity) throw Error('Strava is still working on it. Look on Strava in a few minutes.'); r.strava = j.activity; await rides.add(r); tell('On Strava.'); return true;
      } catch (e) { tell('Not on Strava yet. ' + e.message); return false; } finally { this.busy = false; showRides(); }
    } };
  /* Strava's own button, unaltered and 48 px high, as its brand guidelines ask */
  const CONNECT = '<img src="strava-connect.svg" alt="Connect with Strava" height="48">';
  function paintStrava() {
    if (!$id('s-sv')) return; const i = strava.info, on = !!(i && i.connected), can = !!(PI || cfg.group); $id('s-strava').hidden = $id('s-sprefs').hidden = !can; $id('s-sv').textContent = on ? 'Connected' : strava.note || (i ? 'Not connected' : 'Checking…'); $id('s-sv').className = on ? 'ok' : ''; $id('s-sc').hidden = !can; const sc = $id('s-sc'); sc.className = on ? 'main' : 'sv'; if (on) sc.textContent = 'Disconnect'; else if (!sc.querySelector('img')) sc.innerHTML = CONNECT; $id('s-sa').hidden = !on; $id('s-st').hidden = on || !can; $id('s-rl').hidden = !can || (on ? !i.history : sharing() === undefined); $id('s-sent').hidden = !on || !cfg.auto; $id('s-snone').hidden = on || !$id('s-rl').hidden; $id('s-rc').checked = on ? sharing() === 'yes' : cfg.history !== 'no'; $id('s-ask').hidden = !(on && i.history && sharing() === undefined && S.phase === 'idle'); showRides();
  }

  const practising = () => !!S.demo && !DEMO; // "Try it": no ghost, no surprises
  let queued = false, trying = false; // Start was pressed before any world was loaded; "Try it" is waiting for a world to be chosen
  const before = rescue(); // the page waits for this, to open the route where a cut-short ride stopped

  // the phone app has no address of its own: the website hands it out, from where the app's Update button gets it too
  const APK = 'https://github.com/clk1408-byte/bike-trainer/raw/main/apk/BikeTrainer.apk', ALLOW = "Android asks you to allow the install, because the app isn't in the Play Store.";
  // ---- setup screen ----
  const KEPT = 'Strava is disconnected. Your ride record is kept for when you connect again. To remove it, press Delete my data at the bottom of this page.';
  const RECORD = 'Our server and Cloudflare, the service that runs our website, keep under your Strava ID one line for each ride or run saved on your devices, earlier ones too, so that every device shows them all: day, world, finished or not, distance, climbing, riding time, ride or run. Never heart rate, weight, power, location or time of day. Nobody else sees it. Disconnecting Strava keeps it for when you connect again.';
  const panel = document.createElement('div'); panel.id = 'setup'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Setup'); panel.hidden = true;
  panel.innerHTML = `<div class="in"><header><h1>GPX Ride World<svg class="bolt" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 0 3 14h7.2L8.5 24 21 9h-7.6z"/></svg></h1><span class="top"><button id="s-set">Settings</button><button id="s-back2" hidden>Done</button><button id="s-close" class="main" hidden>Back to the road</button></span></header><p id="s-online" role="status" hidden></p><p id="s-msg" role="status" hidden></p><div id="s-new" hidden><b>A new version is ready.</b> <span>It opens in a few seconds. Rides and settings stay, and you connect the trainer again.</span><div><button id="s-nb" class="main">Update now</button></div></div><div id="s-back" hidden><b id="s-bt"></b><div><button id="s-bc" class="main">Continue ride</button><button id="s-bs">End it and save</button></div></div><button id="s-ftp" class="main" hidden></button><section id="s-sum" hidden></section>
   <p id="s-nobt" class="warn" hidden></p>${tlog.android ? `<section id="s-apk"><a class="get" href="${APK}">Get the Android app</a><p class="hint">${ALLOW} Already have it? Open it from your home screen.</p></section>` : ''}
   <div id="s-home"><div class="cols"><div class="main-col">
   <button id="s-worlds"><span class="pics" aria-hidden="true"><img src="pic-moraine.jpg" alt=""><img src="pic-tremblant.jpg" data-pic="tremblant" data-run alt=""><img src="pic-pollenca.jpg" alt=""><img src="pic-amsterdam-home.jpg" data-pic="amsterdam-home" data-run alt=""></span><span class="txt2"><b id="s-h1"></b><span id="s-h2"></span></span><span class="go2">Choose a world &rarr;</span></button>
   <section id="s-now"><h2>Your ride is still going</h2><p class="hint">The worlds and workouts are back when you finish.</p><div><button id="s-go" class="main">Back to your ride</button> <button id="s-end">Finish and save</button></div></section><div id="s-work"><h2>Workouts</h2><p class="hint" id="s-wh"></p><div id="s-wl"></div><p class="hint run">You control the treadmill. The app never changes its speed or incline, because a belt that changes without warning could make you fall. It only reads your speed.</p></div></div>
   <div class="side"><section><h2>Connect</h2><div class="seg" role="group" aria-label="Sport"><button type="button" id="s-ride">Cycling</button><button type="button" id="s-run">Running</button></div><div class="dev run"><b id="s-mn">Treadmill or foot pod</b><span id="s-m"></span><button id="s-mb" class="main">Connect</button></div><div class="run" id="s-pod"><p id="s-cal"></p><button id="s-slower">Slower</button> <button id="s-faster">Faster</button><p class="hint">If the pace here differs from the treadmill's, adjust it. A pod or watch gives speed only.</p></div><div class="dev ride"><b>Trainer</b><span id="s-t"></span><button id="s-tb" class="main">Connect</button></div><div class="dev"><b>Chest strap</b><span id="s-h"></span><button id="s-hb">Connect</button></div>
   <p class="hint"><button class="txt" id="s-help">Trouble connecting?</button><span class="ride"> · <button class="txt" id="s-any">My trainer isn't in the list</button></span></p></section><section id="s-strava"><h2>Strava</h2><div class="dev"><b>Your account</b><span id="s-sv"></span><button id="s-sc" class="main" hidden>Connect</button></div><p id="s-st" class="hint" hidden><a href="about.html" target="_blank" rel="noopener">Privacy</a></p><p class="hint" id="s-sent" hidden>Rides of 2 minutes or longer are sent to Strava when you finish. Change that in Settings.</p></section></div></div>
   <section id="s-hist"><h2>History</h2><p class="hint">Rides saved on this laptop, and from your other devices if you keep one history. A ride goes to Strava only if you connect it above, or download the file and add it on <a href="https://www.strava.com/upload/select" target="_blank" rel="noopener">Strava's upload page</a>.</p><ul id="s-rides"></ul></section></div>
   <div id="s-prefs" hidden><div class="cols two"><div><section><h2>You</h2><p class="hint ride" id="s-def" hidden>Weight, bike weight and FTP are starting values until you change them.</p><label>Name <input id="s-name" maxlength="20" placeholder="Shown to your friends" autocomplete="off"></label><label class="ride">Weight <span class="kg"><input id="s-kg" type="number" step="0.5" aria-label="Weight"><span class="seg" role="group" aria-label="Weight unit"><button type="button" id="s-ukg">kg</button><button type="button" id="s-ulb">lbs</button></span></span></label><label class="ride">Bike weight <input id="s-bike" type="number" step="0.1"></label><label class="ride">FTP in watts <input id="s-w" type="number" min="60" max="500"></label><label class="run">Comfortable 5 km time <input id="s-easy" inputmode="numeric" placeholder="35:00" autocomplete="off"></label><p class="hint run">The time you would take over 5 km at a pace you could chat at (minutes:seconds). It sets the time shown for each run.</p><div id="s-rider"><img alt="" id="s-face"><span id="s-kitn"></span><button id="s-kit">Choose Rider</button></div><label class="tick ride"><input type="checkbox" id="s-world"> Show my best laps to everybody on the leaderboard</label><p class="hint ride" id="s-as"></p></section></div><div><section class="ride" id="s-open" hidden><h2>Riding with others</h2><label class="tick"><input type="checkbox" id="s-seen"> Let others on my route see me</label><p class="hint">Everyone riding the same route sees each other, on the road and on the map: your name, rider, place and speed. Never your watts or heart rate. Only while you ride. To meet friends, pick a route and a time. Turned off, you are still counted among the athletes online, as a number and nothing else.</p><p class="hint" id="s-oldg" hidden>Your old group is still used when this can't be reached. <button id="s-oldleave">Leave group</button></p></section><section class="ride" id="s-grp"><h2>Ride with friends</h2><p id="s-gs"></p><div id="s-out"><label>Invite link or server address <input id="s-link" placeholder="https://…" autocomplete="off" spellcheck="false"></label><button id="s-join">Join</button></div><div id="s-inn" hidden><button id="s-copy" class="main">Copy invite link</button><button id="s-leave">Leave group</button></div><p class="hint">Friends see your name, rider, route, place, speed and watts. Never your heart rate.</p></section><section id="s-sprefs"><h2>Strava</h2><div id="s-ask" hidden><b>New: keep a record of your rides?</b><p class="hint">${RECORD}</p><div><button id="s-ay" class="main">Yes, keep it</button> <button id="s-an">No thanks</button></div></div><div id="s-rl" hidden><label class="tick"><input type="checkbox" id="s-rc"> Keep a record of my rides under my Strava ID</label><p class="hint">${RECORD} Unticking this or Delete my data removes it.</p></div><p id="s-sa" class="hint" hidden><label class="tick"><input type="checkbox" id="s-au"> Send each ride to Strava when I finish (2 minutes or longer)</label></p><p class="hint" id="s-snone">Connect Strava on the home page to choose what is sent.</p></section><section class="ride"><h2>Trainer list</h2><p class="hint"><label class="tick"><input type="checkbox" id="s-tell"> Report which trainer worked. No name: only its model, what it sent and your kind of device.</label></p></section></div></div></div>
   <p class="hint" id="s-ver"></p><p class="hint"><button class="txt" id="s-up">Check for updates</button> <span id="s-upt" role="status"></span></p><p class="hint"><button class="txt" id="s-log">Send a problem report</button></p><p class="hint"><a href="routes/" target="_blank" rel="noopener">All routes</a> · <a href="what-you-need" target="_blank" rel="noopener">What you need</a> · <a href="about.html" target="_blank" rel="noopener">About, privacy and credits</a> · <button class="txt" id="s-forget">Delete my data</button> <span id="s-forgot" role="status"></span>${tlog.android || tlog.ios ? '' : ` · <a id="s-apk" href="${APK}">Get the Android app</a>`}</p></div>`;

  // ---- the workouts, drawn as on the phone ----
  const zone = p => p < 56 ? '#6b7785' : p < 76 ? '#3b82f6' : p < 88 ? '#2bb673' : p < 106 ? '#e0a81e' : p < 121 ? '#f07a2b' : '#e5484d';
  /* the workout as coloured blocks. In a ride: where you are, and your power (share of FTP) on top */
  function chart(p, now, trace, ftp) {
    const W = 1000, H = 100, top = Math.max(120, ...p.steps.map(s => Math.max(s.from, s.to) * 1.05)), x = t => +(W * t / p.total).toFixed(1), y = v => +Math.max(1, H - H * v / top).toFixed(1);
    let h = p.steps.map(s => { const a = s.erg ? s.from : s.effort || 100, b = s.erg ? s.to : a, x0 = x(s.start), x1 = x(s.start + s.seconds) - (p.steps.length > 1 ? 2 : 0); return '<path d="M' + x0 + ' ' + H + 'V' + y(a) + 'L' + x1 + ' ' + y(b) + 'V' + H + 'Z" fill="' + (s.erg || s.run ? zone(Math.max(a, b)) : '#8b5cf6') + '"' + (now >= s.start + s.seconds ? ' opacity=".45"' : '') + '/>'; }).join('');
    if (trace && ftp > 0) { const n = Math.min(400, trace.length); let d = '', pen = false; for (let i = 0; i < n; i++) { const a = Math.floor(i * trace.length / n), b = Math.floor((i + 1) * trace.length / n); let sum = 0, c = 0; for (let k = a; k < b; k++) if (trace[k] > 0) { sum += trace[k]; c++; } if (!c) { pen = false; continue; } d += (pen ? 'L' : 'M') + x((a + b) / 2) + ' ' + y(100 * sum / c / ftp); pen = true; } if (d) h += '<path d="' + d + '" fill="none" stroke="#fff" stroke-width="2" vector-effect="non-scaling-stroke"/>'; }
    if (now >= 0) h += '<rect x="' + (x(now) - 2) + '" y="0" width="4" height="' + H + '" fill="#fff"/>';
    return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' + h + '</svg>';
  }
  const mins = s => { const m = Math.round(s / 60); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : ''); };
  function paintWorkouts() {
    const l = $id('s-wl'); l.textContent = '';
    (cfg.sport === 'run' ? runs() : C.LIBRARY).map((w, i) => i).sort((a, b) => !a - !b /* the free ride last, as on the phone */).forEach(i => {
      const p = planOf(i), b = document.createElement('button'); b.dataset.plan = i;
      b.innerHTML = '<span><b></b><small></small></span>' + (p.steps.length > 1 ? chart(p, -1) : '<small></small>'); b.querySelector('b').textContent = p.name; b.querySelector('small').textContent = p.steps.length > 1 ? mins(p.total) : ''; if (p.steps.length === 1) b.lastChild.textContent = p.note;
      b.onclick = () => showWorkout(i); l.append(b);
    });
  }
  const target1 = s => s.run ? s.kmh.toFixed(1) + ' km/h' + (s.incline ? ', ' + s.incline + '%' : '') : s.test ? 'all out' : !s.erg ? 'ERG off' : (Math.round(cfg.ftp * s.from / 100) === Math.round(cfg.ftp * s.to / 100) ? Math.round(cfg.ftp * s.from / 100) : Math.round(cfg.ftp * s.from / 100) + '–' + Math.round(cfg.ftp * s.to / 100)) + ' W';
  function showWorkout(i) {
    const p = planOf(i), d = document.createElement('dialog'), guided = !!p.steps[0].run; d.id = 'workout'; d.setAttribute('aria-labelledby', 'wk-h');
    d.innerHTML = '<header><h2 id="wk-h"></h2><button id="wk-x">Close</button></header><p class="t"></p><p class="note"></p>' + (p.steps.length > 1 ? chart(p, -1) : '') + '<div id="wk-pace"></div>' + (p.steps.length > 1 ? '<label class="tick"><input type="checkbox" id="wk-beeps"> Beep before each step change</label>' : '') + '<div class="acts"><button id="wk-go" class="main">Start</button><button id="wk-world" class="main"></button></div><ul></ul>';
    const bp = d.querySelector('#wk-beeps'); if (bp) { bp.checked = cfg.beeps !== false; bp.onchange = () => { cfg.beeps = bp.checked; save(); }; }
    const again = () => { save(); paintWorkouts(); d.onclose = null; d.close(); d.remove(); showWorkout(i); }, pace = d.querySelector('#wk-pace');
    /* a guided run needs your pace before it can say a speed */
    if (guided && !cfg.run5k) {
      pace.innerHTML = '<p><b>How fast do you run?</b> Your speeds are worked out from this.</p><label>A recent 5 km time (minutes:seconds) <input id="wk-time" inputmode="numeric" placeholder="25:00" autocomplete="off"></label><label>Or a comfortable running speed (km/h) <input id="wk-easy" inputmode="decimal" placeholder="9.5" autocomplete="off"></label><p class="warn" role="alert" hidden>Enter a time such as 25:00, or a speed between 4 and 18 km/h.</p><button id="wk-save" class="main">Show my speeds</button>';
      pace.querySelector('#wk-save').onclick = () => { const v = C.runSpeed(pace.querySelector('#wk-time').value, pace.querySelector('#wk-easy').value); if (!v) { pace.querySelector('.warn').hidden = false; return; } cfg.run5k = v; cfg.run5kEasy = false; cfg.runNudge = 0; if (!cfg.easy5k && !pace.querySelector('#wk-time').value.trim()) cfg.easy5k = Math.round(18000 / (v * .79)); again(); };
    } else if (guided) {
      pace.innerHTML = '<p>You set the treadmill. The screen tells you when to speed up or slow down.</p><div class="acts"><button id="wk-slow">All slower</button><button id="wk-fast">All faster</button><button id="wk-pc">Change my pace</button></div>';
      for (const [id, by] of [['wk-slow', -1], ['wk-fast', 1]]) pace.querySelector('#' + id).onclick = () => { cfg.runNudge = C.clamp(cfg.runNudge + by, -10, 10); again(); };
      pace.querySelector('#wk-pc').onclick = () => { cfg.run5k = 0; again(); };
    }
    d.querySelector('#wk-world').textContent = cfg.sport === 'run' ? 'Run in a world' : 'Ride it in a world'; d.querySelector('h2').textContent = p.name; d.querySelector('.t').textContent = p.steps.length > 1 ? mins(p.total) : ''; d.querySelector('.note').textContent = p.note;
    const u = d.querySelector('ul'), row = (s, cls) => { const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('span'); li.className = cls || ''; a.textContent = C.hms(s.seconds) + '  ' + s.label; b.textContent = target1(s); li.append(a, b); u.append(li); }, same = (a, b) => a.seconds === b.seconds && a.erg === b.erg && a.from === b.from && a.to === b.to && a.run === b.run && a.kmh === b.kmh;
    if (guided && !cfg.run5k) { d.querySelector('.acts').hidden = true; u.hidden = true; }
    if (p.steps.length > 1) for (let k = 0; k < p.steps.length;) { const s = p.steps[k]; let n = 1; while (k + 2 * n + 1 < p.steps.length && same(s, p.steps[k + 2 * n]) && same(p.steps[k + 1], p.steps[k + 2 * n + 1])) n++; if (n > 1) { const li = document.createElement('li'); li.className = 'x'; li.textContent = n + ' x'; u.append(li); row(s, 'in'); row(p.steps[k + 1], 'in'); k += 2 * n; } else { row(s); k++; } }
    const pick1 = () => { if (cfg.sport === 'run') cfg.runPlan = i; else cfg.plan = i; save(); nameStart(); };
    d.onclose = () => d.remove(); d.onclick = e => { if (e.target === d) d.close(); }; d.querySelector('#wk-x').onclick = () => d.close();
    d.querySelector('#wk-go').onclick = () => { pick1(); if (!ready() && !S.back) { d.close(); S.demo = DEMO; connectBox(true); return; } d.close(); S.demo = DEMO; start(true); };
    d.querySelector('#wk-world').onclick = () => { if (!window.worlds) return; pick1(); d.close(); openWorlds(); };
    document.body.append(d); d.showModal(); d.querySelector('#wk-go').focus({ preventScroll: true });
  }
  function openWorlds(tryOne) { if (!window.worlds) return say2('The 3D world is still loading.'); closeSetup(); if (S.phase === 'idle') window.worlds.open({ kg: cfg.kg, bike: cfg.bike, ftp: cfg.ftp, easy: easySecs(), easySet: !!(cfg.easy5k || cfg.run5k) }, running(), tryOne === true); }
  /* Try it: a practice ride with a made-up trainer, in a world you choose first */
  function tryIt() {
    if (S.phase !== 'idle') return; if (S.back) return openSetup('First continue your unfinished ride, or save it.');
    if (!window.worlds) return say2('The 3D world is still loading.'); cfg.plan = cfg.runPlan = 0; save(); nameStart(); openWorlds(true); S.demo = trying = true;
  }
  /* Start was pressed with nothing connected: connect right here, without leaving the world or the workout chosen */
  function connectBox(bare) {
    if ($id('join')) return; const run = running(), d = document.createElement('dialog'); d.id = 'join'; d.setAttribute('aria-labelledby', 'jn-h');
    const row = (k, name) => '<div class="dev" data-k="' + k + '"><b>' + name + '</b><span></span><button class="main"></button></div>';
    d.innerHTML = '<header><h2 id="jn-h"></h2><button id="jn-x">Close</button></header>' + row(run ? 'm' : 't', run ? 'Treadmill or foot pod' : 'Trainer') + row('h', 'Chest strap (optional)') + '<p class="t"></p><p id="jn-msg" class="warn" role="status" hidden></p><div class="acts"><button id="jn-go" class="main"></button></div>' + (run ? '' : '<p><button class="txt" id="jn-any">My trainer isn\'t in the list</button></p>') + '<p class="t"></p><div class="acts"><button id="jn-try"></button></div>';
    const [how, look_] = d.querySelectorAll('.t'); d.querySelector('h2').textContent = 'Connect your ' + (run ? 'treadmill' : 'trainer') + ' to start'; how.textContent = run ? 'Press a button on the treadmill console to wake it.' : 'Pedal a few turns to wake the trainer, and wear the strap.'; look_.textContent = 'Just looking? Nothing is saved.';
    d.querySelector('#jn-go').textContent = run ? 'Start run' : 'Start ride'; d.querySelector('#jn-try').textContent = 'Try it without a ' + (run ? 'treadmill' : 'trainer');
    const paintBox = () => {
      for (const e of d.querySelectorAll('.dev')) { const k = e.dataset.k, from = $id('s-' + k + 'b'); e.querySelector('span').textContent = $id('s-' + k).textContent; e.querySelector('span').className = $id('s-' + k).className; e.querySelector('button').textContent = from.textContent; }
      d.querySelector('#jn-go').disabled = !ready(); const m = d.querySelector('#jn-msg'), t = !canBt() ? noBt() : $id('s-msg').hidden ? '' : $id('s-msg').textContent; m.textContent = t; m.hidden = !t;
    };
    for (const e of d.querySelectorAll('.dev')) e.querySelector('button').onclick = () => { $id('s-' + e.dataset.k + 'b').onclick(); paintBox(); };
    if (!run) d.querySelector('#jn-any').onclick = () => { pick(trainer, true); paintBox(); };
    d.querySelector('#jn-go').onclick = () => { if (!ready()) return; d.close(); start(bare); };
    d.querySelector('#jn-try').onclick = () => { d.close(); S.demo = true; start(bare); };
    const timer = setInterval(paintBox, 400); d.onclose = () => { clearInterval(timer); d.remove(); };
    d.querySelector('#jn-x').onclick = () => d.close(); say2(''); paintBox(); document.body.append(d); d.showModal(); d.querySelector('.dev button').focus({ preventScroll: true });
  }
  /* out of a practice ride from the road: Home ends it, Back ends it and offers the worlds again */
  function leavePractice(again) { finish(); if (again) tryIt(); else openSetup(''); }
  /* the Start button on the road says which workout it starts */
  const nameStart = () => { const b = document.querySelector('#keys [data-p=start]'); if (b) b.textContent = cfg.sport === 'run' ? (cfg.runPlan && runs()[cfg.runPlan] ? 'Start ' + runs()[cfg.runPlan][0] : 'Start run') : cfg.plan ? 'Start ' + C.LIBRARY[cfg.plan][0] : 'Start ride'; };
  /* cycling or running: two different machines, and the page shows what belongs to the one chosen */
  function setSport(sport) {
    if (S.phase !== 'idle' || cfg.sport === sport) return; const old = sport === 'run' ? trainer : mill; if (old.wanted || old.state !== 'off') { old.wanted = false; old.state = 'off'; lost(old); old.out = null; try { old.dev.gatt.disconnect(); } catch (e) { } }
    cfg.sport = sport; save(); S.sent = ''; showRider(); paintSport(); paint();
  }
  function askRecord(then) {
    if ($id('recq')) return; const d = document.createElement('dialog'); d.id = 'recq'; d.setAttribute('aria-labelledby', 'rq-h');
    d.innerHTML = '<header><h2 id="rq-h">One ride history on all your devices?</h2><button id="rq-x">Close</button></header><p></p><div class="acts"><button id="rq-yes" class="main">Yes, keep it</button><button id="rq-no">No thanks</button></div>';
    d.querySelector('p').textContent = RECORD + ' You can change your answer in Settings.';
    for (const [i, yes] of [['#rq-yes', true], ['#rq-no', false]]) d.querySelector(i).onclick = () => { strava.choose(yes); d.close(); then(); };
    d.querySelector('#rq-x').onclick = () => d.close(); d.onclose = () => d.remove(); document.body.append(d); d.showModal();
  }
  function paintSport() {
    const run = cfg.sport === 'run', set = (i, t) => { $id(i).textContent = t; }; panel.classList.toggle('running', run); $id('s-ride').setAttribute('aria-pressed', !run); $id('s-run').setAttribute('aria-pressed', run);
    set('s-h1', run ? 'Run a world' : 'Ride a world'); set('s-h2', run ? 'Real routes in 3D, and a 400 m stadium track. Your treadmill sets the speed.' : 'Real roads in 3D, from Ottawa to Banff and Mallorca. The trainer follows the hills.'); set('s-wh', run ? 'Run on its own, or in a world.' : 'Pick one to ride it on its own, or in a world.');
    $id('s-pod').hidden = !(cfg.pod && mill.state === 'on'); for (const e of document.querySelectorAll('#s-worlds [data-pic]')) e.src = 'pic-' + (run && e.dataset.run !== undefined ? 'run-' : '') + e.dataset.pic + '.jpg'; set('s-cal', 'Speed calibration: ' + cfg.podPercent + ' %'); paintWorkouts(); nameStart();
  }

  // ---- the summary of a ride, as on the phone ----
  // after a ride it heads the home page; from History it opens in a window over it, so the page stays where it was
  let freshRide = 0;
  function summary(r, pop) {
    const e = pop ? document.createElement('dialog') : $id('s-sum'), m = C.summary(r.samples), p = C.plan(...r.plan), hr = m.avgHr > 0 ? m.avgHr + ' (max ' + m.maxHr + ')' : '–';
    e.innerHTML = '<header><div><h2></h2><p class="hint"></p></div><button>Close</button></header>' + (p.steps.length > 1 ? chart(p, -1, r.samples.reduce((t, s) => { if (s[7] >= 0 && s[7] < p.total) t[s[7]] = s[1]; return t; }, Array(p.total).fill(0)), r.ftp) : '') + '<div class="tiles"></div>';
    e.querySelector('h2').textContent = r.name; e.querySelector('.hint').textContent = when(r.start) + (r.plan[0] !== r.name ? ' · ' + r.plan[0] : ''); e.querySelector('button').onclick = () => pop ? e.close() : e.hidden = true;
    for (const [n, v] of r.run ? [['Time', C.hms(m.movingS)], ['Distance (km)', (m.distM / 1000).toFixed(2)], ['Average pace (/km)', C.pace(m.distM / m.movingS * 3.6)], ['Heart rate', hr]] : [['Time', C.hms(m.movingS)], ['Distance (km)', (m.distM / 1000).toFixed(2)], ['Average power (W)', m.avgWatts], ['Normalized (W)', m.normWatts], ['Max power (W)', m.maxWatts], ['Work (kJ)', m.kj], ['Cadence (rpm)', m.avgCadence > 0 ? m.avgCadence : '–'], ['Heart rate', hr]]) { const s = document.createElement('span'), b = document.createElement('b'), l = document.createElement('small'); b.textContent = v; l.textContent = n; s.append(b, l); e.querySelector('.tiles').append(s); }
    if (!pop) { e.hidden = false; freshRide = r.start; App.rides().then(l => { const c = window.badges.card(JSON.parse(l), () => window.badges.open(r.run)); if (c && !e.hidden && e.isConnected) e.append(c); }).catch(x => note('badges: ' + x.message)); return; }
    e.id = 'ride'; e.setAttribute('aria-label', r.name); e.addEventListener('close', () => e.remove()); document.body.append(e); e.showModal();
  }

  // ---- riding without a world: the numbers, as on the phone ----
  const live = document.createElement('div'); live.id = 'live'; live.hidden = true; live.setAttribute('role', 'dialog'); live.setAttribute('aria-label', 'Your ride');
  live.innerHTML = '<div class="in"><p id="l-state"></p><h2 id="l-step"></h2><div class="big"><span><b id="l-w"></b><small id="l-t"></small></span><span><b id="l-left"></b><small id="l-ls"></small></span></div><div id="l-chart"></div><p id="l-cue" role="status"></p><p id="l-next"></p><div class="tiles"><span><small>Cadence (rpm)</small><b id="l-cad"></b></span><span><small>Heart rate (bpm)</small><b id="l-hr"></b></span><span><small>Ride time</small><b id="l-time"></b></span><span><small>Distance (km)</small><b id="l-dist"></b></span></div><p id="l-msg" role="status"></p><div class="acts"><button data-p="easier">Easier</button><span id="l-level"></span><button data-p="harder">Harder</button></div><div class="acts"><button data-p="pause" class="main" id="l-pause">Pause</button><button data-p="skip" id="l-skip">Skip step</button><button data-p="finish" class="stop">Finish</button><button data-p="full">Full screen</button></div></div>';
  live.onclick = e => { const b = e.target.closest('button'); if (!b) return; const p = b.dataset.p; if (p === 'finish') { if (b.textContent === 'Finish' && S.moving >= 10) { b.textContent = 'Finish and save?'; setTimeout(() => b.textContent = 'Finish', 4000); return; } b.textContent = 'Finish'; } press(p); paintLive(); };
  function showLive() { panel.hidden = true; live.hidden = false; paintLive(); live.querySelector('#l-pause').focus({ preventScroll: true }); }
  function paintLive() {
    if (live.hidden || S.phase === 'idle' || !S.plan) return;
    const s = step(), on = S.phase === 'riding', many = S.plan.steps.length > 1, i = S.plan.indexAt(S.pos), next = i >= 0 ? S.plan.steps[i + 1] : null, set = (id, v) => { const e = $id(id); if (e.textContent !== '' + v) e.textContent = v; };
    set('l-state', on ? '● RECORDING' : S.phase === 'armed' ? (S.run ? 'START THE BELT' : 'START PEDALLING') : S.manual ? 'PAUSED' : 'PAUSED · ' + (S.run ? 'start the belt' : 'pedal') + ' to continue'); $id('l-state').className = on ? 'on' : '';
    set('l-step', !s ? 'Complete' : many ? s.label : S.plan.name); set('l-w', S.run ? C.pace(S.kmh) : S.watts < 0 ? '–' : S.watts); set('l-t', S.run ? 'min per km · ' + Math.max(0, S.kmh).toFixed(1) + ' km/h' : s && !s.erg ? 'watts · ERG off' : 'target ' + target() + ' W'); for (const e of [$id('l-level').parentNode, $id('l-cad').parentNode]) e.hidden = S.run;
    set('l-left', many ? (s ? C.hms(s.start + s.seconds - S.pos) : '0:00') : C.hms(S.moving)); set('l-ls', many ? 'left in step' : 'ride time');
    const t = []; for (const x of S.samples) if (x[7] >= 0 && x[7] < S.plan.total) t[x[7]] = x[1]; const c = many ? chart(S.plan, S.pos, Array.from({ length: S.plan.total }, (v, k) => t[k] || 0), cfg.ftp) : ''; if (live.__c !== c) { live.__c = c; $id('l-chart').innerHTML = c; }
    set('l-next', next ? 'Next: ' + C.hms(next.seconds) + ' ' + next.label + ', ' + target1(next) : '');
    /* a guided run: the speed to set, large, beside your own */
    const c2 = S.run ? C.coach(S.plan, S.pos, S.kmh) : null, cue = $id('l-cue'); cue.hidden = !c2; $id('l-next').className = c2 && c2.soon ? 'soon' : ''; if (c2) { set('l-step', s.label + ' · ' + C.hms(s.start + s.seconds - S.pos) + ' left'); set('l-w', c2.target); set('l-t', 'set the treadmill to, km/h'); set('l-left', c2.you); set('l-ls', 'your speed, km/h'); set('l-cue', [c2.say, c2.incline].filter(Boolean).join(' · ')); cue.className = c2.say === 'On target' ? 'ok' : ''; set('l-next', c2.next); } set('l-cad', S.cadence < 0 ? '–' : S.cadence); set('l-hr', S.hr > 0 ? S.hr : '–'); set('l-time', C.hms(S.moving)); set('l-dist', (S.dist / 1000).toFixed(2));
    set('l-msg', !ready() ? (S.run ? 'Treadmill disconnected. Reconnecting… (your run is kept)' : 'Trainer disconnected. Reconnecting… (your ride is kept)') : on && S.erg.backedOff ? 'Load reduced. Spin up and it will come back.' : S.message);
    set('l-level', s && !s.erg ? 'Slope ' + S.slope.toFixed(1) + ' %' : Math.round(S.scale * 100) + ' %'); set('l-pause', S.manual ? 'Resume' : 'Pause'); $id('l-pause').disabled = S.phase === 'armed'; $id('l-skip').hidden = !many;
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.body.append(panel, live);
    if (!C.LIBRARY[cfg.plan]) cfg.plan = 0; paintWorkouts(); nameStart();
    const link = location.href.split('?')[0]; // for the pop-up: an invite stays in it
    const join = location.hash.startsWith('#join='); if (join) { const l = C.invite(location.href, rnd); history.replaceState(null, '', location.pathname + location.search); if (l) { if (!cfg.group && !cfg.name) cfg.kit = 'grey'; cfg.group = l; save(); } else cfg.badlink = 1; }
    if (cfg.mine === undefined && (cfg.kg !== 75 || cfg.ftp !== 200 || cfg.bike !== 8.165 || cfg.name)) cfg.mine = true;
    if (cfg.mine === undefined) rides.all().then(l => { if (l.length) { cfg.mine = true; save(); $id('s-def').hidden = true; } }).catch(() => 0);
    $id('s-def').hidden = !!cfg.mine; for (const i of ['s-kg', 's-bike', 's-w', 's-ukg', 's-ulb']) $id(i).addEventListener(i.startsWith('s-u') ? 'click' : 'change', () => { cfg.mine = true; save(); $id('s-def').hidden = true; });
    $id('s-easy').onchange = e => { setEasy(e.target.value); e.target.value = mmss(easySecs()); }; 
    $id('s-name').value = cfg.name; showKg(); $id('s-w').value = cfg.ftp; showRider(); paintSport(); $id('s-ride').onclick = () => setSport('ride'); $id('s-run').onclick = () => setSport('run'); $id('s-mb').onclick = () => tapMill(); for (const [i, by] of [['s-slower', -1], ['s-faster', 1]]) $id(i).onclick = () => { cfg.podPercent = C.clamp(cfg.podPercent + by, 80, 120); save(); paintSport(); }; 
    $id('s-name').onchange = e => { cfg.name = e.target.value.trim(); save(); world.send(); if ($id('s-as')) $id('s-as').dispatchEvent(new Event('name')); };
    const num = (id, k, a, b) => $id(id).onchange = e => { const v = parseFloat(e.target.value); if (Number.isFinite(v)) cfg[k] = C.clamp(v, a, b); e.target.value = cfg[k]; save(); }; $id('s-kg').onchange = e => { const v = parseFloat(e.target.value); if (Number.isFinite(v)) cfg.kg = C.clamp(cfg.unit === 'lb' ? Math.round(v / LB * 100) / 100 : v, 35, 160); showKg(); save(); }; $id('s-bike').onchange = e => { const v = parseFloat(e.target.value); if (Number.isFinite(v)) cfg.bike = C.clamp(cfg.unit === 'lb' ? Math.round(v / LB * 1000) / 1000 : v, 4, 30); showKg(); save(); }; for (const u of ['kg', 'lb']) $id('s-u' + u).onclick = () => { cfg.unit = u; showKg(); save(); }; num('s-w', 'ftp', 60, 500);
    $id('s-kit').onclick = chooseRider;
    $id('s-worlds').onclick = () => { S.demo = DEMO; trying = false; if (S.phase === 'idle') { cfg.plan = cfg.runPlan = 0; save(); nameStart(); } openWorlds(); }; /* from the picture: a free ride, as on the phone */
    $id('s-close').onclick = closeSetup; const tap = l => () => { if (l.state === 'on' || l.wanted) { l.wanted = false; l.state = 'off'; lost(l); try { l.dev.gatt.disconnect(); } catch (e) { } paint(); } else pick(l); }; $id('s-tb').onclick = tap(trainer); $id('s-hb').onclick = tap(strap); tapMill = tap(mill); $id('s-any').onclick = () => pick(trainer, true);
    $id('s-set').onclick = () => showPrefs(true); $id('s-back2').onclick = () => showPrefs(false); $id('s-help').onclick = helpBox; $id('s-go').onclick = closeSetup; $id('s-end').onclick = finish;
    $id('s-join').onclick = () => { const l = C.invite($id('s-link').value, rnd); if (!l) { say2("That isn't a group link. It starts with https://"); return; } cfg.group = l; group.status = 'Connecting…'; group.fails = group.next = 0; $id('s-link').value = ''; save(); showGroup(); group.tell(); strava.look(); };
    $id('s-tell').checked = cfg.tell; $id('s-tell').onchange = e => { cfg.tell = e.target.checked; save(); if (!cfg.tell) { write('tlog', {}); write('tout', {}); } };
    const shownAs = () => { $id('s-as').textContent = onBoard() ? 'Everybody sees them as ' + publicName() + ', with time, watts and date. Never your heart rate or weight.' : 'Your laps are only on this laptop.'; };
    $id('s-world').checked = onBoard(); $id('s-world').onchange = e => { world.share(e.target.checked); shownAs(); }; $id('s-as').addEventListener('name', shownAs); shownAs();
    $id('s-rc').onchange = e => { const on = strava.info && strava.info.connected; if (on) return strava.choose(e.target.checked); if (e.target.checked) { delete cfg.history; delete cfg.historyV; } else strava.choose(false); save(); };
    $id('s-ay').onclick = () => strava.choose(true); $id('s-an').onclick = () => strava.choose(false);
    $id('s-au').checked = cfg.auto; $id('s-au').onchange = e => { cfg.auto = e.target.checked; save(); paintStrava(); };
    $id('s-sc').onclick = async () => { if (!(strava.info && strava.info.connected)) { if (sharing() === undefined) return askRecord(() => strava.connect()); return strava.connect(); } try { await strava.ask({ do: 'disconnect' }); } catch (e) { say2(e.message); return; } if (cfg.cloud) { cloud('leave', { key: cfg.cloud }).catch(e => note('shared history: ' + e.message)); leftShared(); showRides(); } if (cfg.history === 'yes') say2(KEPT); strava.look(); };
    $id('s-forget').onclick = async () => { const said = $id('s-forgot'); if (S.phase !== 'idle') return; if (!confirm("Delete your data from our server?\n\nIt takes you off the leaderboard and turns it off, removes your lap summaries and ride record, and disconnects Strava. Rides and settings on this laptop stay.")) return;
      said.textContent = 'Deleting…'; const ok = await forget(); said.textContent = ok ? 'Deleted.' : "Not deleted: the server can't be reached. Try again later, or write to " + ['hello', 'gpxrideworld.com'].join('@') + '.'; if (ok) { delete cfg.history; delete cfg.historyOff; delete cfg.historyV; leftShared(); showRides(); $id('s-world').checked = false; shownAs(); strava.look(); } };
    $id('s-seen').onchange = () => { cfg.visible = cfg.told = $id('s-seen').checked; cfg.told = true; if (!cfg.visible) { hangUp(); group.pals = []; group.status = ''; } save(); showGroup(); };
    $id('s-oldleave').onclick = () => $id('s-leave').onclick();
    $id('s-leave').onclick = () => { cfg.group = ''; group.pals = []; group.status = ''; save(); showGroup(); strava.look(); };
    $id('s-copy').onclick = async () => { const t = location.origin + location.pathname + '#join=' + cfg.group; try { await navigator.clipboard.writeText(t); $id('s-copy').textContent = 'Copied. Send it to your friend.'; setTimeout(() => $id('s-copy').textContent = 'Copy invite link', 3500); } catch (e) { prompt('Copy this link:', t); } };
    // "Version 2.0 (build 310)", the build number in small print. build.json says which build this page is; remembered for use without internet
    const showVersion = n => { const v = $id('s-ver'); v.textContent = 'Version ' + window.VERSION; if (n) { const s = document.createElement('small'); s.textContent = ' (build ' + n + ')'; v.append(s); } };
    const seen = 'build-' + window.BUILD; showVersion(Number(localStorage.getItem(seen)));
    fetch('build.json', { cache: 'no-cache' }).then(r => r.json()).then(j => { if (j.page === window.BUILD && Number(j.build)) { localStorage.setItem(seen, Number(j.build)); showVersion(Number(j.build)); } }).catch(() => 0);
    $id('s-up').onclick = look; $id('s-nb').onclick = () => { if (S.phase === 'idle') location.reload(); };
    // A small window to choose where to write from: many people read their mail on a website and have no email app, so a
    // plain email link does nothing for them. The report goes in the email. Windows cuts email links off at about 2,000
    // characters, so only what fits goes in (errors and lost connections first, then the latest lines); "Copy the report"
    // has all of it. The address is put together only here, so programs that collect addresses don't find it in the page.
    const SUBJECT = 'GPX Ride World problem report', mailto = (to, body) => 'mailto:' + to + '?subject=' + encodeURIComponent(SUBJECT) + '&body=' + encodeURIComponent(body);
    function reportText(to) { const take = new Set(), short = t => Array.from(t).slice(0, 160).join(''), lines = log.map(short), bad = /error|disconnect|refused|fail|trainer:|send:|storage|rescue/i;
      const body = cut => ['What went wrong?', '', '', '', '--- Report (please leave this in) ---', short(navigator.userAgent), ...lines.filter((l, i) => take.has(i)), ...(cut ? ['(Only part of the report fits here. To send all of it, press "Copy the report" in the app and paste it here.)'] : [])].join('\r\n');
      const newest = lines.map((l, i) => i).reverse();
      for (const i of [...newest.filter(i => bad.test(lines[i])), ...newest.filter(i => !bad.test(lines[i]))]) { take.add(i); if (mailto(to, body(true)).length > 1900) { take.delete(i); break; } }
      return body(take.size < lines.length); }
    $id('s-log').onclick = () => { if ($id('report')) return; const to = ['hello', 'gpxrideworld.com'].join('@'), text = reportText(to), q = encodeURIComponent, rest = '&subject=' + q(SUBJECT) + '&body=' + q(text);
      const e = document.createElement('dialog'); e.id = 'report'; e.setAttribute('aria-label', 'Send a problem report');
      e.innerHTML = '<header><h2>Send a problem report</h2><button data-x>Close</button></header><p>Where do you read your email? A new message opens with the report already in it. Say what went wrong and press Send.</p><div class="acts"><button data-web="gmail">Gmail</button><button data-web="outlook">Outlook or Hotmail</button><button data-web="yahoo">Yahoo</button><button data-app>My email app</button></div><p class="t">Sign in to your email first. If the message comes up empty, press the button again.</p><p>Something else? Copy the report, paste it into an email and send it to <b></b>.</p><div class="acts"><button data-copy>Copy the report</button></div><p class="t" role="status"></p>';
      e.querySelector('b').textContent = to; const web = { gmail: 'https://mail.google.com/mail/?view=cm&fs=1&to=' + q(to) + '&su=' + q(SUBJECT) + '&body=' + q(text), outlook: 'https://outlook.live.com/mail/0/deeplink/compose?to=' + q(to) + rest, yahoo: 'https://compose.mail.yahoo.com/?to=' + q(to) + rest };
      for (const b of e.querySelectorAll('[data-web]')) b.onclick = () => open(web[b.dataset.web], '_blank', 'noopener');
      e.querySelector('[data-app]').onclick = () => { const a = document.createElement('a'); a.href = mailto(to, text); a.click(); };
      e.querySelector('[data-copy]').onclick = async () => { const all = navigator.userAgent + '\n' + log.join('\n'), said = e.querySelector('[role=status]');
        try { await navigator.clipboard.writeText(all); said.textContent = 'Copied. Paste it into your email.'; }
        catch (x) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([all], { type: 'text/plain' })); a.download = 'gpx-ride-world-report.txt'; a.click(); said.textContent = 'This browser would not copy it. It is saved in your Downloads folder instead: attach it to your email.'; } };
      e.querySelector('[data-x]').onclick = () => e.close(); e.addEventListener('close', () => e.remove()); document.body.append(e); e.showModal(); };
    if (cfg.group) group.status = 'Connecting…'; showGroup(); if (!canBt()) { $id('s-nobt').hidden = false; $id('s-nobt').textContent = noBt(); } else if (navigator.bluetooth.getAvailability) navigator.bluetooth.getAvailability().then(ok => { if (!ok) { $id('s-nobt').hidden = false; $id('s-nobt').textContent = 'Bluetooth is off on this computer, or it has none. Turn it on, or plug in a small USB Bluetooth adapter.'; } });
    openSetup(join ? cfg.badlink ? 'That invite link is damaged. Ask for a new one.' : 'You joined the group. Type your name under Settings, then connect your trainer.' : ''); delete cfg.badlink; if (updating) { if ($id('s-msg').hidden) say2(WAIT); setTimeout(settle, 10000); } world.send(); before.then(() => { offerBack(); if (!S.back && S.phase === 'idle') tlog.end(); tlog.post(); }); if (!canBt()) tlog.failed('no-bluetooth'); if (!canBt() && !DEMO && (!window.__hold || window.__popup)) warnBrowser(link); /* __hold: the browser tests, which have no Bluetooth */ document.addEventListener('visibilitychange', () => { if (!document.hidden) tlog.post(); }); $id('s-bc').onclick = goBack; $id('s-bs').onclick = saveBack; paint();
    const want = [...$id('pick').options].find(o => o.value === ASKED); if (want && S.phase === 'idle') { say2(want.textContent + ' is chosen. ' + (cfg.sport === 'run' ? 'Connect your treadmill' : 'Connect your trainer') + ' and press Start, or try it without one.'); history.replaceState(null, '', location.pathname); }
    const q2 = new URLSearchParams(location.search); if (q2.has('state')) { history.replaceState(null, '', location.pathname); strava.back(q2).then(() => strava.look()); } else strava.look();
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { }
    if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(e => note('offline copy: ' + e)).then(reg => {
      helper = reg;
      if (!reg) settle(); else reg.update().then(() => { const w = reg.installing || reg.waiting; if (w) w.addEventListener('statechange', () => { if (w.state === 'redundant') settle(); }); else if (!fresh) settle(); }).catch(settle);
      const ask = () => { if (reg && !document.hidden && S.phase === 'idle') reg.update().catch(() => 0); }; ask(); document.addEventListener('visibilitychange', ask); // the browser itself asks for a new version only now and then
      const w = navigator.serviceWorker, keep = () => w.controller && w.controller.postMessage({ keep: $id('pick').value }), m = $id('msg'); w.addEventListener('controllerchange', keep); // the very first visit loads its ride before this helper is awake: it keeps that one too
      w.addEventListener('message', e => { if (e.data.mb && window.rideProgress) window.rideProgress(); if (e.data.mb && !m.hidden && $id('pick').value === e.data.ride) m.textContent = 'Downloading the ride… ' + e.data.mb.toFixed(1) + ' MB'; });
    });
  });
  let tapMill;
  const LB = 2.20462, showKg = () => { const lb = cfg.unit === 'lb', i = $id('s-kg'); i.min = lb ? 77 : 35; i.max = lb ? 353 : 160; i.value = lb ? Math.round(cfg.kg * LB * 2) / 2 : Math.round(cfg.kg * 10) / 10; const b = $id('s-bike'); b.min = lb ? 9 : 4; b.max = lb ? 66 : 30; b.value = Math.round(cfg.bike * (lb ? LB : 1) * 10) / 10; $id('s-ukg').setAttribute('aria-pressed', !lb); $id('s-ulb').setAttribute('aria-pressed', lb); };
  // the riders; the pictures are made by tools/rider_pictures.py
  const RIDERS = [['navy', 'Navy'], ['grey', 'Grey'], ['olive', 'Olive'], ['ruby', 'Onyx'], ['sunny', 'Sunny'], ['forest', 'Forest'], ['coral', 'Coral'], ['stripe', 'Stripes'], ['ember', 'Ember'], ['violet', 'Violet']], OLD = [['sky', 'Sky']]; // ten to choose from; the old one is still drawn for whoever has it
  const pic = k => 'riders/' + (cfg.sport === 'run' ? 'run-' : '') + k + '.jpg', worn = () => cfg.sport === 'run' && cfg.runner || cfg.kit; // a runner wears their rider's colours until they pick others
  const showRider = () => { const k = [...RIDERS, ...OLD].find(r => r[0] === worn()) || RIDERS[0]; $id('s-face').src = pic(k[0]); $id('s-kit').textContent = cfg.sport === 'run' ? 'Choose Runner' : 'Choose Rider'; $id('s-kitn').textContent = k[1]; };
  /* said at once, on opening, in a browser that can never reach a trainer */
  function warnBrowser(link) {
    const d = document.createElement('dialog'); d.id = 'nobt'; d.setAttribute('aria-labelledby', 'nobt-h'); d.innerHTML = '<h2 id="nobt-h">This browser won\'t work with your trainer</h2><p></p><input readonly hidden aria-label="Link to this page"><div><button class="main">Copy link</button> <button>Look around anyway</button></div>';
    d.querySelector('p').textContent = useThis(); const [copy, look] = d.querySelectorAll('button'), box = d.querySelector('input'); look.onclick = () => d.close(); d.onclose = () => d.remove();
    copy.onclick = async () => { try { await navigator.clipboard.writeText(link); copy.textContent = 'Copied'; } catch (e) { box.hidden = false; box.value = link; box.select(); } };
    if (tlog.android) { const p = document.createElement('p'); p.innerHTML = 'Or <a href="' + APK + '">get the Android app</a>. ' + ALLOW; d.querySelector('input').before(p); }
    document.body.append(d); d.showModal();
  }
  function chooseRider() {
    const d = document.createElement('dialog'); d.id = 'riders'; const what = cfg.sport === 'run' ? 'runner' : 'rider'; d.setAttribute('aria-label', 'Choose your ' + what); d.innerHTML = '<header><h2>Choose your ' + what + '</h2><button>Close</button></header><div class="g"></div>'; d.querySelector('header button').onclick = () => d.close(); d.onclose = () => { d.remove(); $id('s-kit').focus(); }; d.onclick = e => { if (e.target === d) d.close(); };
    for (const [k, n] of RIDERS) { const b = document.createElement('button'), i = document.createElement('img'); i.src = pic(k); i.alt = ''; b.append(i, n); b.dataset.kit = k; b.setAttribute('aria-pressed', k === worn()); b.onclick = () => { if (cfg.sport === 'run') cfg.runner = k; else cfg.kit = k; save(); showRider(); d.close(); }; d.lastChild.append(b); }
    document.body.append(d); d.showModal(); (d.querySelector('[aria-pressed=true]') || d.querySelector('.g button')).focus();
  }
  const say2 = t => { $id('s-msg').textContent = t; $id('s-msg').hidden = !t; };
  function openSetup(t, ftp) { queued = false; if (S.phase === 'idle') { trying = false; S.demo = DEMO; } if (window.worlds) window.worlds.close(); say2(t || ''); const b = $id('s-ftp'); b.hidden = !ftp; if (ftp) { b.textContent = 'Use ' + ftp + ' W as your new FTP'; b.onclick = () => { cfg.ftp = C.clamp(ftp, 60, 500); $id('s-w').value = cfg.ftp; save(); b.hidden = true; }; } panel.hidden = false; live.hidden = true; const on = S.phase !== 'idle', c = $id('s-close'); c.hidden = !on && !S.route; c.textContent = on ? 'Back to your ride' : 'Back to the road'; panel.classList.toggle('busy', on); if (window.worlds) for (const a of window.worlds.sounds) a.suspend().catch(() => { }); showNew(); showRides(); panel.scrollTo(0, 0); }
  function closeSetup() { panel.hidden = true; live.hidden = true; showPrefs(false); }
  function showPrefs(on) { if (on) { $id('s-easy').value = mmss(easySecs()); } panel.classList.toggle('prefs', on); $id('s-home').hidden = on; $id('s-prefs').hidden = !on; $id('s-set').hidden = on; $id('s-back2').hidden = !on; panel.scrollTo(0, 0); }
  const HELP = [['Trainer', 'Pedal a few turns to wake it. Close other cycling apps (Tacx, Wahoo, Zwift, Rouvy): a trainer talks to one app at a time. If it is not in the list, press "My trainer isn\'t in the list".'],
    ['Treadmill', 'Press a button on the treadmill console to wake it, and close other treadmill apps. The app only reads it: you set speed and incline yourself.'],
    ['Foot pod or running watch', 'Move your foot to wake a pod, or turn on the watch\'s heart rate and pace broadcast. It gives speed only.'],
    ['Chest strap', 'Wet the contacts and put it on so it wakes up. Keep a watch that is also paired to it away.'],
    ['Browser', 'Google Chrome or Microsoft Edge on a computer, Chrome on Android. Opera may work too, but has not been tried with this app.'],
    ['Still stuck?', 'Turn Bluetooth off and on, then try again. Or send a problem report from the bottom of the home page.']];
  function helpBox() {
    const d = document.createElement('dialog'); d.id = 'help'; d.setAttribute('aria-labelledby', 'hp-h'); d.innerHTML = '<header><h2 id="hp-h">Trouble connecting?</h2><button>Close</button></header>';
    for (const [h, t] of HELP) { const p = document.createElement('p'), b = document.createElement('b'); b.textContent = h; p.append(b, document.createElement('br'), t); d.append(p); }
    d.querySelector('button').onclick = () => d.close(); d.onclose = () => d.remove(); document.body.append(d); d.showModal();
  }
  /* the easy 5 km, in seconds: said in Settings, or else what follows from the pace given for the guided runs, or else 35 minutes */
  const EASY = 2100, easySecs = () => cfg.easy5k || (cfg.run5k ? Math.round(18000 / (cfg.run5k * .79)) : EASY), mmss = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  function setEasy(text) {
    const m = String(text).trim().match(/^(\d{1,2})(?::([0-5]\d))?$/), t = m ? m[1] * 60 + +(m[2] || 0) : 0; if (t < 1000 || t > 4500) return false; cfg.easy5k = t;
    if (!cfg.run5k || cfg.run5kEasy) { cfg.run5k = 18000 / t / .79; cfg.run5kEasy = true; cfg.runNudge = 0; } save(); return true; // the guided runs don't ask again; a race time given there stays
  }
  function askRunner(then) {
    if ($id('you')) return; const d = document.createElement('dialog'); d.id = 'you'; d.setAttribute('aria-labelledby', 'you-h');
    d.innerHTML = '<header><h2 id="you-h">About your running</h2><button id="you-x">Close</button></header><p>How long would 5 km take you at a pace you could chat at? Keep 35:00 if you are not sure; you can change it in Settings.</p><label>Comfortable 5 km <input id="you-easy" inputmode="numeric" autocomplete="off"></label><p class="warn" role="alert" hidden>Enter a time between 17:00 and 75:00.</p><div class="acts"><button id="you-go" class="main">Use this and start</button></div>';
    const at = i => d.querySelector(i); at('#you-easy').value = mmss(EASY);
    at('#you-go').onclick = () => { if (!setEasy(at('#you-easy').value)) { at('.warn').hidden = false; return; } $id('s-easy').value = mmss(cfg.easy5k); paintWorkouts(); d.close(); then(); };
    at('#you-x').onclick = () => d.close(); d.onclose = () => d.remove(); document.body.append(d); d.showModal(); at('#you-go').focus({ preventScroll: true });
  }
  /* before the first real ride: weight, bike and FTP, already filled in, so that one press accepts them */
  function askYou(then) {
    if ($id('you')) return; const lb = () => cfg.unit === 'lb', d = document.createElement('dialog'); d.id = 'you'; d.setAttribute('aria-labelledby', 'you-h');
    d.innerHTML = '<header><h2 id="you-h">About you</h2><button id="you-x">Close</button></header><p>These set your speed on the road and your workout targets. Keep them if you are not sure; you can change them in Settings.</p><label>Weight (<span class="u"></span>) <input id="you-kg" type="number" step="0.5"></label><label>Bike weight (<span class="u"></span>) <input id="you-bike" type="number" step="0.1"></label><label>FTP in watts <input id="you-w" type="number" min="60" max="500"></label><div class="acts"><button id="you-unit"></button><button id="you-go" class="main">Use these and start</button></div>';
    const at = i => d.querySelector(i), show = () => { for (const u of d.querySelectorAll('.u')) u.textContent = lb() ? 'lbs' : 'kg'; at('#you-unit').textContent = lb() ? 'Use kg' : 'Use lbs'; at('#you-kg').value = Math.round(cfg.kg * (lb() ? LB : 1) * 10) / 10; at('#you-bike').value = Math.round(cfg.bike * (lb() ? LB : 1) * 10) / 10; };
    const read = () => { const k = parseFloat(at('#you-kg').value), b = parseFloat(at('#you-bike').value), w = parseFloat(at('#you-w').value), f = lb() ? LB : 1; if (Number.isFinite(k)) cfg.kg = C.clamp(Math.round(k / f * 100) / 100, 35, 160); if (Number.isFinite(b) && Math.abs(b / f - cfg.bike) >= .05) cfg.bike = C.clamp(b / f, 4, 30); if (Number.isFinite(w)) cfg.ftp = C.clamp(Math.round(w), 60, 500); };
    at('#you-w').value = cfg.ftp; show();
    at('#you-unit').onclick = () => { read(); cfg.unit = lb() ? 'kg' : 'lb'; show(); };
    at('#you-go').onclick = () => { read(); cfg.mine = true; save(); showKg(); $id('s-w').value = cfg.ftp; $id('s-def').hidden = true; paintWorkouts(); d.close(); then(); };
    at('#you-x').onclick = () => d.close(); d.onclose = () => d.remove(); document.body.append(d); d.showModal(); at('#you-go').focus({ preventScroll: true });
  }
  const WORD = { off: 'Not connected', connecting: 'Connecting…', retry: 'Trying again…', on: 'Connected', failed: 'No connection. Is it awake, and free from other apps?', unfit: "This one can't be used here", nobt: 'Turn on Bluetooth first' };
  function paint() { if (!$id('s-t')) return; for (const [l, t, b] of [[trainer, 's-t', 's-tb'], [strap, 's-h', 's-hb'], [mill, 's-m', 's-mb']]) { $id(t).textContent = (l.state === 'on' ? l.name + ': connected' : (l.name && l.wanted ? l.name + ': ' : '') + WORD[l.state]); $id(t).className = l.state === 'on' ? 'ok' : ''; $id(b).textContent = l.state === 'on' ? 'Disconnect' : l.wanted ? 'Stop' : 'Connect'; } $id('s-pod').hidden = !(cfg.pod && mill.state === 'on'); }
  function showGroup() { if (!$id('s-gs')) return; $id('s-open').hidden = !LIVE; $id('s-grp').hidden = !!LIVE; $id('s-seen').checked = cfg.visible; $id('s-oldg').hidden = !cfg.group; $id('s-out').hidden = !!cfg.group; $id('s-inn').hidden = !cfg.group; $id('s-gs').textContent = !cfg.group ? 'Not in a group.' : group.pals.length ? 'Here now: ' + group.pals.map(p => p.name).join(', ') : group.status; }
  /* a ride from another device: only its line is known */
  function otherRide(at, o) {
    const li = document.createElement('li'), t = document.createElement('span'), x = document.createElement('button'), name = (window.badges && window.badges.NAMES[o.course]) || (o.run ? 'Run' : 'Ride');
    t.textContent = new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) + ' · ' + name + ' · ' + (o.m / 1000).toFixed(1) + ' km · ' + C.hms(o.secs) + ' · from another device';
    x.textContent = 'Delete'; x.onclick = () => { if (x.textContent === 'Delete') { x.textContent = 'Really delete?'; setTimeout(() => x.textContent = 'Delete', 4000); return; } (cfg.cloudDrop = cfg.cloudDrop || []).push(o); save(); li.remove(); strava.share(); };
    li.append(t, x); return li;
  }
  async function showRides() {
    const u = $id('s-rides'); let l = [], others = []; try { l = (await rides.all()).sort((a, b) => a.start - b.start); const h = await sharedRides(); l = h.saved.filter((r, n) => !h.gone[n]); others = h.others; } catch (e) { note('rides: ' + e); } /* this laptop's own rides show whatever happens */ u.textContent = ''; if (!l.length && !others.length) { u.innerHTML = '<li>No rides yet.</li>'; return; }
    const all = l.map(r => [r.start, r]).concat(others.map(o => [new Date(o.date + 'T12:00').getTime(), null, o])).sort((a, b) => b[0] - a[0]).slice(0, 60);
    for (const [at, r, o] of all) { if (o) { u.append(otherRide(at, o)); continue; } const ph = document.createElement('button'); ph.hidden = !(r.photos && r.photos.length); if (!ph.hidden) { ph.textContent = 'Photos (' + r.photos.length + ')'; ph.onclick = () => showPhotos(r); } const m = C.summary(r.samples), li = document.createElement('li'), t = document.createElement('span'), b = document.createElement('button'), x = document.createElement('button'); t.textContent = when(r.start) + ' · ' + r.name + ' · ' + (m.distM / 1000).toFixed(1) + ' km · ' + C.hms(m.movingS) + ' · ' + (r.run ? C.pace(m.distM / m.movingS * 3.6) + ' /km' : m.avgWatts + ' W'); b.textContent = 'Download'; b.onclick = () => download(r); x.textContent = 'Delete'; const dt = document.createElement('button'); dt.textContent = 'Details'; dt.onclick = () => summary(r, true); x.onclick = async () => { if (x.textContent === 'Delete') { x.textContent = 'Really delete?'; setTimeout(() => x.textContent = 'Delete', 4000); return; } const o = C.record(r, lapTimes()); await rides.remove(r.start); if (o && cfg.history === 'yes') { (cfg.cloudDrop = cfg.cloudDrop || []).push(o); save(); strava.share(); } showRides(); }; const m2 = document.createElement(r.strava ? 'a' : 'button'); if (r.strava) { m2.textContent = 'View on Strava'; m2.className = 'sv-link'; m2.href = 'https://www.strava.com/activities/' + r.strava; m2.target = '_blank'; m2.rel = 'noopener'; } else { m2.textContent = 'Send to Strava'; m2.hidden = !(strava.info && strava.info.connected); m2.onclick = () => strava.send(r, t => { say2(t); $id('s-msg').scrollIntoView({ block: 'nearest' }); }); }
      li.append(t, b, dt, ph, m2, x); u.append(li); }
  }

  const saveJpg = (b, name) => { const a = document.createElement('a'), url = URL.createObjectURL(b); a.href = url; a.download = name.replace(/[^\p{L}\p{N} ._-]/gu, '') + '.jpg'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60e3); };
  function showPhotos(r) {
    const d = document.createElement('dialog'), urls = []; d.id = 'photos'; d.setAttribute('aria-label', 'Ride photos'); d.innerHTML = '<header><h2>Ride photos</h2><button>Close</button></header><p></p><div class="act"><button class="main">Download all</button></div><div class="g"></div>'; d.querySelector('header button').onclick = () => d.close(); d.onclose = () => { d.remove(); urls.forEach(u => URL.revokeObjectURL(u)); }; d.onclick = e => { if (e.target === d) d.close(); };
    d.querySelector('p').textContent = r.strava ? 'Strava only accepts photos added by you. Download them, open the ride on Strava, and drop them in.' : 'Click a photo to download it.'; const name = i => 'GPX Ride World ' + r.name + ' ' + new Date(r.start).toISOString().slice(0, 10) + ' ' + (i + 1);
    d.querySelector('.act button').onclick = async () => { for (let i = 0; i < r.photos.length; i++) { saveJpg(r.photos[i].blob, name(i)); await new Promise(k => setTimeout(k, 350)); } }; if (r.strava) { const a = document.createElement('a'); a.href = 'https://www.strava.com/activities/' + r.strava + '/edit'; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'View on Strava'; a.className = 'sv-link'; d.querySelector('.act').append(a); }
    r.photos.forEach((p, i) => { const b = document.createElement('button'), m = document.createElement('img'), u = URL.createObjectURL(p.blob); urls.push(u); m.src = u; m.alt = ''; b.append(m, p.text); b.onclick = () => saveJpg(p.blob, name(i)); d.lastChild.append(b); }); document.body.append(d); d.showModal();
  }

  // ---- keys: space pauses, up and down change the load, F fills the screen ----
  addEventListener('keydown', e => {
    if ($id('join') || $id('you') || $id('help') || $id('recq') || $id('riders') || $id('photos') || $id('nobt') || $id('workout') || $id('ride') || $id('report') || $id('worlds') && !$id('worlds').hidden || $id('badges') && !$id('badges').hidden || $id('board') && !$id('board').hidden) return; if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'Escape' && !panel.hidden && panel.classList.contains('prefs')) { showPrefs(false); return; } if (e.key === 'Escape' && !panel.hidden) { if (!$id('s-close').hidden) closeSetup(); return; } if (!panel.hidden) return; const k = e.key === ' ' ? (S.phase === 'idle' ? '' : 'pause') : e.key === 'ArrowUp' ? 'harder' : e.key === 'ArrowDown' ? 'easier' : /^f$/i.test(e.key) ? 'full' : null;
    if (k === null) return; if (e.key === ' ' && e.target.tagName === 'BUTTON') return; e.preventDefault(); e.stopImmediatePropagation(); if (k) press(k);
  }, true);
  function press(p) {
    if (p === 'start') start(); else if (p === 'finish' || p === 'done') finish(); else if (p === 'numbers') { if (S.demo && S.world && S.phase !== 'idle') leavePractice(false); else openSetup(''); } else if (p === 'worlds') { if (S.phase === 'idle') openWorlds(); else if (S.demo) leavePractice(true); } else if (p === 'easier' || p === 'harder') { if (S.phase !== 'idle') change(p === 'harder' ? 1 : -1); }
    else if (p === 'try') { if (S.phase === 'idle' && !S.back) { cfg.plan = cfg.runPlan = 0; save(); nameStart(); S.demo = trying = true; } }
    else if (p === 'real') { if (S.phase === 'idle') { S.demo = DEMO; trying = false; } }
    else if (p === 'pause') { if (S.ask) return; if (S.manual) S.manual = false; else if (S.phase === 'riding' || S.phase === 'paused') pause(true); }
    else if (p === 'together') { if (group.waiting()) { group.go = true; group.tell(); } }
    else if (p === 'seen' || p === 'unseen') { cfg.told = true; cfg.visible = p === 'seen'; save(); showGroup(); }
    else if (p === 'skip') { const s = step(); if (s && S.phase !== 'idle' && S.plan.steps.length > 1) S.pos = s.start + s.seconds; }
    else if (p === 'again') { if (S.lapAsk) S.lapAsk = 0; else if (S.ask) { S.ask = false; S.world.again(); S.tickAt = Date.now(); S.manual = false; } }
    else if (p === 'full') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => { }); }
  }
  // a background thread keeps the second hand going when another window is in front
  let clock; try { clock = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),1000)'], { type: 'text/javascript' }))); clock.onmessage = tick; } catch (e) { setInterval(tick, 1000); }

  return {
    state() {
      const on = S.phase !== 'idle' && !!S.world, now = Date.now(), j = { run: running(), setup: !panel.hidden || !live.hidden, name: cfg.name, riding: on, ready: ready(), kit: cfg.kit, watts: S.watts, cadence: S.cadence, hr: S.hr, draft: cfg.draft, photos: cfg.photos, race: cfg.race, ghosts: cfg.ghost, pacers: cfg.pacer, demo: S.demo, practice: practising(), runner: cfg.runner || '', board: board.now };
      if (cfg.group || group.live) { j.group = group.status; j.pals = group.pals.map(p => Object.assign({}, p, { age: now - p.at })); }
      if (group.live) { j.dots = group.dots; if (group.waiting()) j.together = true; if (group.goAt && group.goAt - now > -3000) j.count = Math.max(0, Math.ceil((group.goAt - now) / 1000)); }
      if (cfg.visible && !cfg.told && shared()) j.tell = true;
      if (S.back && S.back.place) { j.key = S.back.place[6]; j.d = S.back.place[0]; }
      if (on) {
        const s = step(), m = S.phase === 'riding', h = hills(), w = S.world;
        Object.assign(j, { moving: m, hills: h, time: S.moving, dist: S.dist, target: s && !s.erg ? 0 : target(), step: h ? '' : s ? s.label : 'Complete', left: h || !s || S.plan.steps.length === 1 ? '' : C.hms(s.start + s.seconds - S.pos), canSkip: S.plan.steps.length > 1, level: h ? 'Hills ' + Math.round(S.feel * 100) + '%' : s && !s.erg ? 'Slope ' + S.slope + '%' : Math.round(S.scale * 100) + '%', paused: S.manual,
          message: !ready() ? (S.run ? 'Treadmill' : 'Trainer') + ' disconnected. Reconnecting…' : S.phase === 'armed' ? (S.run ? 'Start the belt' : 'Start pedalling') : S.phase === 'paused' ? (S.ask ? '' : S.manual ? 'Paused' : S.run ? 'Paused. Start the belt to continue.' : 'Paused. Pedal to continue.') : S.erg.backedOff ? 'Load reduced. Spin up and it will come back.' : S.message, key: w.key, lap: w.laps, ask: S.ask || S.lapAsk > 0, rolling: S.lapAsk > 0, last: S.ask || S.lapAsk > 0 ? S.last : null, d: w.d, v: m ? w.v : 0, shelter: m ? w.shelter : 0, ahead: m ? ahead(now) : 0, age: m ? Math.min(1500, now - S.tickAt) : 0 });
        if (!h && S.plan.steps.length > 1) { const next = S.plan.steps[S.plan.indexAt(S.pos) + 1], on = S.plan.indexAt(S.pos) >= 0; Object.assign(j, { chart: S.plan.steps.map(p => p.run ? [p.seconds, p.effort, p.effort, 1] : [p.seconds, p.from, p.to, p.erg ? 1 : 0]), pos: S.pos, coach: S.run ? C.coach(S.plan, S.pos, S.kmh) : null, next: on && next ? 'Next: ' + C.hms(next.seconds) + ' ' + next.label + ', ' + target1(next) : '' }); }
        if (S.track) { const t = S.track, [title, text] = t.text(w); j.track = { state: t.state, surge: t.surge, place: t.place, lane: w.lane, title, text, field: t.field.map(r => ({ id: r.id, name: r.name, d: r.d, v: S.phase === 'riding' ? r.v : 0, lane: r.lane })) }; }
        if (race()) j.finish = S.finishAt; if (S.ghost.state) { const g = S.ghost, [title, text] = g.text(w); j.ghost = { state: g.state, d: g.d(), v: g.v(), w: g.watts, left: g.left, won: g.won, title, text }; }
        if (S.run && S.chaser.state) { const c = S.chaser, [title, text] = c.text(); j.ghost = { runner: true, state: c.state, d: c.d(w), lap: c.laps(w), v: m ? c.v : 0, w: 1, left: c.left, won: c.won, title, text }; }
      }
      return JSON.stringify(j);
    },
    /* a world was picked; "same" when it is the one already on the screen */
    async rides() { const h = await sharedRides(); return JSON.stringify(h.mine.map((o, n) => { if (o && h.saved[n].start === freshRide) o.fresh = true; return h.gone[n] ? null : o; }).filter(Boolean).concat(h.others)); },
    asked: ASKED /* the route a route page's button asked for: the world loads it */,
    chosen(same) { if (!trying) return; trying = false; if (same && S.route) start(); else { S.route = null; queued = true; } },
    press, covered: () => !panel.hidden || !live.hidden /* the home page or the numbers: nothing to draw behind them */, seek(d) { if (S.route && S.phase === 'idle') S.route.seek(d); }, before, saved: k => S.back && S.back.place && S.back.place[6] === k ? S.back.place[0] : 0, // otherwise at the start line
    route(t) { const j = JSON.parse(t); if (S.phase !== 'idle') return; try { S.route = C.world(j.key, j.name, j.y, j.vmax, j.d); S.route.loop = !!j.loop; } catch (e) { note('route: ' + e); return; } if ($id('s-close')) $id('s-close').hidden = false; nameStart(); if (queued) { queued = false; start(); } },
    option(k, on) { if (['draft', 'photos', 'race', 'ghost', 'pacer'].includes(k)) { cfg[k] = !!on; save(); } },
    board(key) { board.look(key); },
    join() { world.share(true); if (S.route) board.look(S.route.key); },
    photo(url, text, self) { fetch(url).then(r => r.blob()).then(blob => { if (S.demo || S.phase === 'idle') { if (!self) saveJpg(blob, 'GPX Ride World ' + text); } else if (S.photos.length < 30) { S.photos.push({ blob, text }); rides.more({ photo: { blob, text } }).catch(e => note('photo: ' + e)); } }); },
    log: () => log
  };
})();

/* The mouse pointer leaves the 3D view after 2 seconds of rest and is back as soon as it moves. Only the view itself hides
   it, so it stays over buttons, menus and windows. */
{
  const view = document.getElementById('view'); let timer = 0, at = '';
  const wake = e => {
    const now = e.clientX + ',' + e.clientY; if (e.type === 'pointermove' && now === at) return; at = now;   // a "move" that went nowhere is not one
    view.classList.remove('resting'); clearTimeout(timer); timer = setTimeout(() => view.classList.add('resting'), 2000);
  };
  addEventListener('pointermove', wake, true); addEventListener('pointerdown', wake, true);
}
