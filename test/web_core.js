// Checks that the laptop version's web/core.js gives the same answers as the Android app's classes (see WebCross.java).
const fs = require('fs'), C = require('../web/core.js'), dir = process.argv[2] + '/'; let n = 0;
const ok = (w, a, b) => { n++; if (a !== b) { console.error('Different: ' + w + '\n java ' + String(b).slice(0, 300) + '\n web  ' + String(a).slice(0, 300)); process.exit(1); } };
const near = (w, a, b, e) => { n++; if (!(Math.abs(a - b) <= e)) { console.error('Different: ' + w + ' java ' + b + ' web ' + a); process.exit(1); } };
const hex = l => l.map(b => Buffer.from(b).toString('hex') + '/').join(''), meter = C.SMART.meter();
for (const line of fs.readFileSync(dir + 'cross.txt', 'utf8').trim().split('\n')) {
  const t = line.slice(0, line.indexOf(' ')), p = line.slice(t.length + 1), q = p.split(' ');
  if (t === 'cmd') { const [w, k, s] = q.map(Number); ok(line, hex([C.FEC.targetPower(w), C.FEC.basicResistance(w % 201), C.FEC.rider(k / 10, 8.165), C.FEC.wind(.392), C.FEC.slope(s / 10)]), q[3]); }
  if (t === 'smart') { const [k, w, kg, s] = q.map(Number); ok(line, hex(C.SMART.power(k, w)) + hex(C.SMART.slope(k, s / 10, kg / 10, .51)) + hex(C.SMART.release(k, kg / 10)) + hex(C.SMART.hello(k)), q[4]); }
  if (t === 'read') { const b = Uint8Array.from(Buffer.from(q[0].slice(0, -1), 'hex')); [[C.SMART.bikeData(b), q[1]], [meter(b), q[2]]].forEach(([r, j]) => { ok(line, r === null, j === 'null'); if (r) { const [w, c, k] = j.split(',').map(Number); ok(line, r.watts, w); ok(line, r.cadence, c); near(line, r.kmh, k, 1e-6); } }); ok(line, C.heartRate(b), +q[3]); }
  if (t === 'plan') { const [name, total, ...l] = p.split('|'), x = C.plan(...C.LIBRARY.find(i => i[0] === name)); ok(name, x.total, +total); l.forEach((s, i) => { const [a, b] = s.split(','); ok(name, x.steps[x.indexAt(i * 97)].label, a); near(name, x.percentAt(i * 97), +b, 1e-9); }); }
  if (t === 'erg') { const e = C.erg(); q.forEach((s, i) => { const [c, v] = s.split(','); const w = e.next(200, +c); ok('erg ' + i, w + (e.backedOff ? 'b' : ''), v); if (i === 200) e.restart(); }); }
  if (t === 'draft') { const h = [], l = []; for (let i = 0; i < 400; i++) { h.push(Math.fround(Math.round(100 * Math.sin(i / 30)) / 100)); l.push(i % 100 > 90 ? 6 : 25); } const w = C.world('k', 'n', h, l, 0); let most = 0; q.forEach((s, i) => { w.follow(i % 60 < 40 ? (i * 37 % 160) / 10 : 0); w.ride(1, 200, 85); if (w.finished()) w.again(); const [d, v, k, g] = s.split(',').map(Number); near('draft ' + i, w.d, d, .02); near('draft ' + i, w.v, v, .01); near('shelter ' + i, w.shelter, k, 1e-6); near('load ' + i, w.load(85), g, .01); most = Math.max(most, w.slope() - w.load(85)); }); ok('lighter behind someone ' + most, most > .3 && most < 5, true); }
  if (t === 'wheel') { const [mv, k, d, v, age, mine, g] = q.map(Number), w = C.world('k', 'n', Array(50).fill(0), Array(50).fill(0), 0); w.d = 100; w.v = mv; w.shelter = k; near(line, w.wheel(d, v, age, mine), g, 1e-9); }
  if (t === 'world') { const h = [], l = []; for (let i = 0; i < 400; i++) { h.push(Math.fround(Math.round(4000 * Math.sin(i / 30) + i * 3) / 100)); l.push(i % 100 > 90 ? 6 : 25); } const w = C.world('k', 'n', h, l, 0); q.forEach((s, i) => { w.ride(1, 120 + i % 130, 85); if (w.finished()) w.again(); const [d, v, k] = s.split(',').map(Number); near('world ' + i, w.d, d, .02); near('world ' + i, w.v, v, .01); ok('laps', w.laps, k); }); }
  if (t === 'steep') { const h = [], l = []; for (let i = 0; i < 1201; i++) { h.push(Math.fround(1000 + i * .7 + 30 * Math.sin(i / 40))); l.push(25); } const w = C.world('k', 'n', h, l, 0); let slow = 9; q.forEach((s, i) => { w.ride(1, 100, 95); const [d, v, a, f] = s.split(',').map(Number); near('steep ' + i, w.d, d, .02); near('steep ' + i, w.v, v, .01); near('air ' + i, w.wind(), a, 1e-9); near('finish ' + i, i % 50 ? f : w.toFinish(150, 95), f, 1); if (i > 20) slow = Math.min(slow, w.v); }); ok('never stands still while pedalling ' + slow, slow > .3 && slow < 1.2, true); }
  if (t === 'track') {
    const w = C.world('velodrome', 'n', Array(1501).fill(0), Array(1501).fill(25), 0), seen = []; let m = 1; const r = C.track(200, () => (m = (m * 7 + 3) % 101) / 101), top = [];
    line.slice(6).split(';').filter(Boolean).forEach((s, i) => { const [d, v, l, e, k, c, a, b] = s.split('|'), g = r.ahead(w); w.follow(g); w.ride(1, 7500 - w.d < 750 ? 280 : g > 0 && g < 4 ? 165 : 195, 85); const x = r.step(w, 1, 85, true, true); if (x) seen.push(x); if (i > 100 && !w.finished()) top.push(w.v);
      near('track ' + i, w.d, +d, .01); near('track ' + i, w.v, +v, .01); near('lane ' + i, w.lane, +l, .01); near('rival ' + i, r.field[3].d, +e, .01); ok('track ' + i, [r.place, x, ...r.text(w)].join('|'), [k, c, a, b].join('|')); });
    ok('a whole race', seen[0] + seen.filter(x => x === 'surge').length + seen.slice(-2)[0] + /won|done/.test(seen.slice(-1)[0]), 'gun3belltrue'); ok('nobody stops or flies', Math.min(...top) > 7 && Math.max(...top) < 15, true);
  }
  if (t === 'pack') {
    const h = Array(20001).fill(80), l = Array(20001).fill(25), w = C.world('k', 'n', h, l, 0), f = C.world('k', 'n', h, l, 0), a = C.ghost(() => .5, 600), b = C.ghost(() => .5, 1e9), seen = [];
    line.slice(5).split(';').filter(Boolean).forEach((s, i) => { const p = i > 640 ? 280 : 180, [st, d, wt, c, fs, x, ta, tb] = s.split(','); w.ride(1, p, 85); f.ride(1, 178, 85); const e = a.step(w, 1, p, 85, true, [[f.d, 178]]); let y = ''; if (a.state) y = b.follow(f, 1, 178, a.state, a.left, a.d(), a.v(), a.watts, true); else b.unfollow(); if (e) seen.push(e); if (y) seen.push('friend ' + y);
      ok('pack ' + i, [a.state, a.watts, e, b.state, y, a.text(w)[0], b.text(f)[0]].join(), [st, wt, c, fs, x, ta, tb].join()); near('pack ' + i, a.d(), +d, .05); });
    ok('one wins and the other does not', seen.join(), 'coming,friend coming,race,friend race,won,friend lost');
  }
  if (t === 'chaser') { const way = +line.split(' ')[1], h = Array(way ? 20001 : 81).fill(80), l = h.map(() => 25), w = C.world('k', 'n', h, l, 0); w.loop = !way; let m = 0; const c = C.chaser(() => (m = (m * 7 + 3) % 10) / 10, 120), seen = [];
    line.slice(9).split(';').filter(Boolean).forEach((s, i) => { const kmh = i < 60 ? 6 : i > 150 && i < 600 ? 13 : 10, f = s.split(','); w.run(1, kmh); const e = c.step(w, 1, true); if (e) seen.push(e); if (w.loop && w.finished()) w.again(); ok('chaser ' + i, [c.state, c.laps(w), e, ...c.text()].join(), [f[0], f[3], f[5], f[6], f[7]].join()); near('chaser gap ' + i, c.gap, +f[1], .01); near('chaser place ' + i, c.d(w), +f[2], .05); });
    ok('Christian is beaten by a faster runner', seen.slice(0, 3).join(), 'coming,race,won'); ok('and gets away from one who is slower', seen.includes('lost'), true); }
  if (t === 'ghost') { const h = Array(20001).fill(80), l = Array(20001).fill(25), w = C.world('k', 'n', h, l, 0); let n = 0; const g = C.ghost(() => (n = (n * 7 + 3) % 10) / 10, 600), seen = []; let far = 0, wrong = 0; q.forEach((s, i) => { const p = i > 610 && i < 2000 ? 260 : 180; w.ride(1, p, 85); const e = g.step(w, 1, p, 85, true); if (e) seen.push(e); if (g.state === 3) { const said = !!g.text(w)[0]; if (said && !g.won || g.won && said !== g.left > 15) wrong++; if (!g.won) far = Math.max(far, g.d() - w.d); } const [a, d, x, o, c] = s.split(','); ok('ghost ' + i, g.state + ' ' + g.watts + ' ' + e, a + ' ' + o + ' ' + c); near('ghost ' + i, g.d(), +d, .05); near('ghost ' + i, g.left, +x, 1e-6); }); ok('it is won and lost', seen.includes('won') && seen.includes('lost'), true); ok('a message only when you win', wrong, 0); ok('out of sight when you lose', far > 180, true); }
}
/* Drafting between two riders in a group, with the delays of real life. Each app moves its rider once a second, on its own beat, and
   asks who is ahead just before it moves. A laptop sends its place at once; a phone up to a second later. Each leg takes 50 to 250 ms.
   The one behind gets the draft, the one in front never, and side by side nobody does. */
for (const [one, two] of [['laptop', 'laptop'], ['phone', 'phone'], ['phone', 'laptop'], ['laptop', 'phone']]) for (const gap of [4, 8, 0]) {
  let seed = 7; const dice = () => (seed = (seed * 48271) % 2147483647) / 2147483647, SPEED = 9, truth = (r, t) => SPEED * t + r.start, leg = () => .05 + .2 * dice();
  const rider = (kind, start, beat) => ({ kind, start, beat, w: C.world('k', 'n', Array(2000).fill(0), Array(2000).fill(25), 0), tickAt: 0, trip: .3, inbox: [], seen: null, on: 0, got: 0 });
  const R = [rider(one, 100 + gap, .13), rider(two, 100, .71)], mail = [];
  for (let ms = 0; ms < 120000; ms += 10) {
    const t = ms / 1000;
    for (const [i, r] of R.entries()) {
      const other = R[1 - i];
      for (const m of r.inbox.filter(m => m.due <= t)) r.seen = m;
      r.inbox = r.inbox.filter(m => m.due > t);
      if (ms % 1000 === Math.round(r.beat * 100) * 10) {
        const g = r.seen ? r.w.wheel(r.seen.d, r.seen.v, t - r.seen.at, t - r.tickAt) : 0; r.w.follow(g);
        if (t > 20) { if (r.w.shelter > 0) r.on++; if (r.w.shelter > .1) r.got++; }
        r.w.d = truth(r, t); r.w.v = SPEED; r.tickAt = t; r.send = t + (r.kind === 'phone' ? dice() : .01);
      }
      if (r.send !== undefined && t >= r.send) {
        const up = leg(), down = leg(), lead = t - r.tickAt + r.trip / 2; r.send = undefined; r.trip = up + down;
        /* what the other app hears: the place as sent, and how long the Pi has held it, up to a second */
        const hold = dice(), at = t + up + hold; other.inbox.push({ due: at + down, d: r.w.d + r.w.v * lead, v: r.w.v, at: at - hold + (down - up) / 2 });
      }
    }
  }
  const [front, back] = R, what = one + ' in front of ' + two + ', ' + gap + ' m';
  if (gap) { ok(what + ': never a draft for the one in front', front.on, 0); ok(what + ': the one behind drafts ' + back.got, back.got > 90, true); }
  else ok(what + ': side by side, nobody drafts and nothing flickers', front.on + back.on, 0);
}
for (const k of [0, 1]) {
  const L = fs.readFileSync(dir + 'cross' + k + '.csv', 'utf8').trim().split('\n'), head = L[0].split(',').slice(3).join(',').split('|');
  const samples = L.slice(1).map(l => { const v = l.split(',').slice(1).map(Number); if (v.length < 9) v.push(null); return v; });
  ok('FIT file ' + k, Buffer.from(C.fit({ plan: head, ftp: 210, samples }, -18000)).toString('hex'), fs.readFileSync(dir + 'cross' + k + '.fit').toString('hex'));
}
const inv = (t, w) => ok('invite ' + t, C.invite(t, k => new Uint8Array(k)), w);
inv('https://a.ts.net/r/ABCDEFGH23', 'https://a.ts.net/r/ABCDEFGH23'); inv(' https://a.ts.net/ ', 'https://a.ts.net/r/AAAAAAAAAA'); inv('https://x.github.io/b/#join=https://a.ts.net/r/ABCDEFGH23', 'https://a.ts.net/r/ABCDEFGH23'); inv('http://a.ts.net', null); inv('javascript:alert(1)', null); inv('https://a.ts.net/r/ABCDEFGH23?x', null);
// Silvio pushes about 50 W more than your average, never much over your FTP, and always a little more than the average
for (const [ftp, avg, want] of [[0, 140, 190], [200, 140, 190], [150, 140, 173], [100, 140, 160]]) { const h = Array(4001).fill(80), l = Array(4001).fill(25), w = C.world('k', 'n', h, l, 0), g = C.ghost(() => .5, 100); g.ftp = ftp; for (let i = 0; i < 900 && g.state === 0; i++) { w.ride(1, avg, 85); g.step(w, 1, avg, 85, true); } ok('Silvio at FTP ' + ftp, g.watts, want); }
{ const u = Uint8Array.from.bind(Uint8Array), m = C.SMART.meter(), x = C.SMART.bikeData(u([0x44, 0, 255, 255, 255, 255, 255, 127]));
  ok('impossible trainer numbers', [x.watts, x.cadence, x.kmh].join(), '-1,-1,-1'); ok('impossible meter watts', C.SMART.meter()(u([0, 0, 255, 127])).watts, -1);
  m(u([0x30, 0, 200, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])); const y = m(u([0x30, 0, 200, 0, 100, 0, 0, 0, 1, 0, 10, 0, 1, 0])); ok('impossible wheel and cranks', [y.kmh, y.cadence, y.watts].join(), '0,-1,200');
  ok('Tacx impossible watts', C.FEC.parse(u([0xA4, 9, 0x4E, 0, 0x19, 0, 254, 0, 0, 0xFE, 0x0F, 0, 0]).map((v, i, a) => i === 12 ? a.slice(0, 12).reduce((p, q) => p ^ q) : v)).watts, -1);
  ok('impossible belt', [C.beltSpeed(u([0, 0, 255, 255])), C.beltSpeed(u([0, 0, 0xB0, 4])), C.podSpeed(u([0, 255, 255, 0]), 100)].join(), '-1,12,-1'); }
console.log('Laptop core: ' + n + ' checks passed, same as the Android app');
{ const h = Array(20001).fill(80), l = Array(20001).fill(25), w = C.world('k', 'n', h, l, 0), f = C.world('k', 'n', h, l, 0), g = C.ghost(() => 1, 600), seen = []; let far = 0; for (let i = 0; i < 900; i++) { const p = i > 615 ? 1000 : 180; w.ride(1, p, 85); f.ride(1, 178, 85); const e = g.step(w, 1, p, 85, true, [[f.d, 178]]); if (e) seen.push(e); if (g.state === 2) far = Math.max(far, w.d - g.d()); } if (far <= 400 || seen.join() !== 'coming,race,won') throw Error('400 m clear of the ghost in a group: ' + far + ' ' + seen.join()); console.log('Ghost left far behind in a group: still beaten'); }
{ const q = Array.from({ length: 400 }, (_, i) => [1000 * (i + (i >= 250 ? 30 : 0)), 200, 90, 0, 0, -1]); const f = C.lapFigures(q, -1), g = C.lapFigures(q.map((s, i) => [1000 * i, i < 100 ? 100 : 250, 0, 0, 0, 130]), 99000); if (f.w5 !== -1 || f.w20 !== -1 || f.hr !== -1 || f.cad !== 90 || g.w5 !== 250 || g.hr !== 130 || g.cad !== -1) throw Error('lap figures ' + JSON.stringify([f, g])); console.log('Lap summaries: checked'); }
{ const h = Array(401).fill(100), l = Array(401).fill(30), w = C.world('k', 'n', h, l, 0); while (!w.finished()) w.ride(1, 200, 85); w.began = 5000; const a = w.lap(1005000); if (!a || a.secs !== 1000 || a.w !== 200 || a.len !== 2000 || a.moving < 150 || a.moving > 400) throw Error('lap'); w.seek(900); w.ride(300, 200, 85); if (w.lap(1)) throw Error('half a lap counted'); console.log('Laps: checked'); }
{ const t = Date.UTC(2026, 11, 1, 17), s = [0, 1, 2, 3].map(i => [t + 1000 * i, 200, 90, 30, 10 * i + 10, 140, 0, i, [100, 101, 102, 100][i]]), r = { start: t, name: 'Champlain Lookout', course: 'champlain.2', plan: ['Free ride', '', ''], samples: s };
  const a = C.record(r, [t / 1000 + 2]); ok('ride record', JSON.stringify(a), JSON.stringify({ date: '2026-12-01', done: true, m: 40, up: 2, secs: 4, run: false, course: 'champlain.2' }));
  ok('no lap in this ride', C.record(r, [t / 1000 - 100]).done, false); ok('added route not named', C.record(Object.assign({}, r, { course: 'pack-Home' }), []).course, 'own');
  const old = C.record(Object.assign({}, r, { course: undefined }), []); ok('older ride: its name', old.name, 'Champlain Lookout'); ok('older workout without a world', C.record(Object.assign({}, r, { course: undefined, name: 'Free ride' }), []).name, undefined); ok('nothing recorded', C.record({ samples: [] }, []), null); console.log('Ride record: checked'); }
