// Checks that the laptop version's web/core.js gives the same answers as the Android app's classes (see WebCross.java).
const fs = require('fs'), C = require('../web/core.js'), dir = process.argv[2] + '/'; let n = 0;
const ok = (w, a, b) => { n++; if (a !== b) { console.error('Different: ' + w + '\n java ' + String(b).slice(0, 300) + '\n web  ' + String(a).slice(0, 300)); process.exit(1); } };
const near = (w, a, b, e) => { n++; if (!(Math.abs(a - b) <= e)) { console.error('Different: ' + w + ' java ' + b + ' web ' + a); process.exit(1); } };
const hex = l => l.map(b => Buffer.from(b).toString('hex') + '/').join(''), meter = C.SMART.meter();
for (const line of fs.readFileSync(dir + 'cross.txt', 'utf8').trim().split('\n')) {
  const t = line.slice(0, line.indexOf(' ')), p = line.slice(t.length + 1), q = p.split(' ');
  if (t === 'cmd') { const [w, k, s] = q.map(Number); ok(line, hex([C.FEC.targetPower(w), C.FEC.basicResistance(w % 201), C.FEC.rider(k / 10, 10), C.FEC.wind(), C.FEC.slope(s / 10)]), q[3]); }
  if (t === 'smart') { const [k, w, kg, s] = q.map(Number); ok(line, hex(C.SMART.power(k, w)) + hex(C.SMART.slope(k, s / 10, kg / 10)) + hex(C.SMART.release(k, kg / 10)) + hex(C.SMART.hello(k)), q[4]); }
  if (t === 'read') { const b = Uint8Array.from(Buffer.from(q[0].slice(0, -1), 'hex')); [[C.SMART.bikeData(b), q[1]], [meter(b), q[2]]].forEach(([r, j]) => { ok(line, r === null, j === 'null'); if (r) { const [w, c, k] = j.split(',').map(Number); ok(line, r.watts, w); ok(line, r.cadence, c); near(line, r.kmh, k, 1e-6); } }); ok(line, C.heartRate(b), +q[3]); }
  if (t === 'plan') { const [name, total, ...l] = p.split('|'), x = C.plan(...C.LIBRARY.find(i => i[0] === name)); ok(name, x.total, +total); l.forEach((s, i) => { const [a, b] = s.split(','); ok(name, x.steps[x.indexAt(i * 97)].label, a); near(name, x.percentAt(i * 97), +b, 1e-9); }); }
  if (t === 'erg') { const e = C.erg(); q.forEach((s, i) => { const [c, v] = s.split(','); const w = e.next(200, +c); ok('erg ' + i, w + (e.backedOff ? 'b' : ''), v); if (i === 200) e.restart(); }); }
  if (t === 'draft') { const h = [], l = []; for (let i = 0; i < 400; i++) { h.push(Math.fround(Math.round(100 * Math.sin(i / 30)) / 100)); l.push(i % 100 > 90 ? 6 : 25); } const w = C.world('k', 'n', h, l, 0); let most = 0; q.forEach((s, i) => { w.follow(i % 60 < 40 ? (i * 37 % 160) / 10 : 0); w.ride(1, 200, 85); if (w.finished()) w.again(); const [d, v, k, g] = s.split(',').map(Number); near('draft ' + i, w.d, d, .02); near('draft ' + i, w.v, v, .01); near('shelter ' + i, w.shelter, k, 1e-6); near('load ' + i, w.load(85), g, .01); most = Math.max(most, w.slope() - w.load(85)); }); ok('lighter behind someone ' + most, most > .3 && most < 5, true); }
  if (t === 'world') { const h = [], l = []; for (let i = 0; i < 400; i++) { h.push(Math.fround(Math.round(4000 * Math.sin(i / 30) + i * 3) / 100)); l.push(i % 100 > 90 ? 6 : 25); } const w = C.world('k', 'n', h, l, 0); q.forEach((s, i) => { w.ride(1, 120 + i % 130, 85); if (w.finished()) w.again(); const [d, v, k] = s.split(',').map(Number); near('world ' + i, w.d, d, .02); near('world ' + i, w.v, v, .01); ok('laps', w.laps, k); }); }
}
for (const k of [0, 1]) {
  const L = fs.readFileSync(dir + 'cross' + k + '.csv', 'utf8').trim().split('\n'), head = L[0].split(',').slice(3).join(',').split('|');
  const samples = L.slice(1).map(l => { const v = l.split(',').slice(1).map(Number); if (v.length < 9) v.push(null); return v; });
  ok('FIT file ' + k, Buffer.from(C.fit({ plan: head, ftp: 210, samples }, -18000)).toString('hex'), fs.readFileSync(dir + 'cross' + k + '.fit').toString('hex'));
}
const inv = (t, w) => ok('invite ' + t, C.invite(t, k => new Uint8Array(k)), w);
inv('https://a.ts.net/r/ABCDEFGH23', 'https://a.ts.net/r/ABCDEFGH23'); inv(' https://a.ts.net/ ', 'https://a.ts.net/r/AAAAAAAAAA'); inv('https://x.github.io/b/#join=https://a.ts.net/r/ABCDEFGH23', 'https://a.ts.net/r/ABCDEFGH23'); inv('http://a.ts.net', null); inv('javascript:alert(1)', null); inv('https://a.ts.net/r/ABCDEFGH23?x', null);
console.log('Laptop core: ' + n + ' checks passed, same as the Android app');
{ const h = Array(401).fill(100), l = Array(401).fill(30), w = C.world('k', 'n', h, l, 0); while (!w.finished()) w.ride(1, 200, 85); w.began = 5000; const a = w.lap(1005000); if (!a || a.secs !== 1000 || a.w !== 200 || a.len !== 2000 || a.moving < 150 || a.moving > 400) throw Error('lap'); w.seek(900); w.ride(300, 200, 85); if (w.lap(1)) throw Error('half a lap counted'); console.log('Laps: checked'); }
