/* The ride itself, without screen or Bluetooth: the same rules as the Android app's Fec, Smart, Plan, Erg, World,
   Ride and FitWriter classes, so both feel the same. test/web_core.js compares them with the Java versions. */
'use strict';
const CORE = (() => {
  const MAX_WATTS = 600, TACX = 0, FTMS = 1, WAHOO = 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // more than any rider, bike or runner can do: a reading above these is a fault in the sensor, and counts as no reading (Ble.java)
  const TOP_WATTS = 2500, TOP_CADENCE = 250, TOP_KMH = 150, TOP_RUN_KMH = 45;

  // ---- Tacx: FE-C messages over Bluetooth ----
  const message = (...d) => { const m = new Uint8Array(13); m.set([0xA4, 9, 0x4F, 5, ...d]); m[12] = xor(m, 12); return m; };
  const xor = (b, n) => { let x = 0; for (let i = 0; i < n; i++) x ^= b[i]; return x; };
  const FEC = {
    targetPower(w) { if (!(w >= 0 && w <= MAX_WATTS)) throw Error('watts ' + w); const q = w * 4; return message(0x31, 255, 255, 255, 255, 255, q & 255, q >> 8); },
    basicResistance(r) { if (!(r >= 0 && r <= 200)) throw Error('resistance ' + r); return message(0x30, 255, 255, 255, 255, 255, 255, r); },
    rider(kg, bike) { const r = Math.round(kg * 100), b = Math.round(bike * 20); return message(0x37, r & 255, r >> 8, 255, (b & 15) << 4, b >> 4, 70, 0); },
    wind: kgm => message(0x32, 255, 255, 255, 255, Math.round(clamp(kgm, 0, 1.86) * 100), 127, 100), // the air resistance of the road on the screen, see world().wind
    slope(p) { if (!(p >= -5 && p <= 15)) throw Error('slope ' + p); const g = Math.round((p + 200) * 100); return message(0x33, 255, 255, 255, 255, g & 255, g >> 8, 80); },
    parse(b) {
      if (!b || b.length < 13 || b[0] !== 0xA4 || b[1] !== 9 || xor(b, 12) !== b[12]) return null;
      const d = b.subarray(4), r = { page: d[0], watts: -1, cadence: -1, kmh: -1, status: -1 };
      if (r.page === 0x19) { if (d[2] <= TOP_CADENCE) r.cadence = d[2]; const w = d[5] | (d[6] & 15) << 8; if (w <= TOP_WATTS) r.watts = w; }
      else if (r.page === 0x10) { const s = d[4] | d[5] << 8; if (s * .0036 <= TOP_KMH) r.kmh = s * .0036; }
      else if (r.page === 0x47) { r.last = d[1]; r.status = d[3]; }
      return r;
    }
  };

  // ---- standard trainers (FTMS) and Wahoo's own control ----
  const CRR = .004, bytes = (...v) => Uint8Array.from(v, x => x & 255);
  const road = (kind, p, kg, crr, drag) => {
    if (kind === FTMS) { const g = Math.round(p * 100); return [bytes(0x11, 0, 0, g, g >> 8, Math.round(crr * 10000), Math.round(drag * 100))]; }
    const m = Math.round(kg * 100), r = Math.round(crr * 10000), w = Math.round(drag * 1000), g = Math.min(65535, Math.round((p / 100 + 1) * 32768));
    return [bytes(0x43, m, m >> 8, r, r >> 8, w, w >> 8), bytes(0x46, g, g >> 8)]; // after ERG a KICKR needs the settings again before a gradient
  };
  const SMART = {
    hello: kind => kind === FTMS ? [bytes(0), bytes(7)] : [bytes(0x20, 0xEE, 0xFC)],
    power(kind, w) { if (!(w >= 0 && w <= MAX_WATTS)) throw Error('watts ' + w); return [bytes(kind === FTMS ? 5 : 0x42, w, w >> 8)]; },
    slope(kind, p, kg, wind) { if (!(p >= -5 && p <= 15)) throw Error('slope ' + p); return road(kind, p, kg, CRR, wind); },
    release: (kind, kg) => road(kind, 0, kg, 0, 0),
    bikeData(b) {
      if (!b || b.length < 2) return null;
      const v = new DataView(b.buffer, b.byteOffset, b.length), f = v.getUint16(0, true), r = { watts: -1, cadence: -1, kmh: -1 }; let i = 2;
      try {
        if (!(f & 1)) { r.kmh = v.getUint16(i, true) / 100; i += 2; }
        if (f & 2) i += 2;
        if (f & 4) { r.cadence = v.getUint16(i, true) >> 1; i += 2; }
        if (f & 8) i += 2;
        if (f & 16) i += 3;
        if (f & 32) i += 2;
        if (f & 64) r.watts = Math.max(0, v.getInt16(i, true));
      } catch (e) { return null; }
      if (r.watts > TOP_WATTS) r.watts = -1; if (r.cadence > TOP_CADENCE) r.cadence = -1; if (r.kmh > TOP_KMH) r.kmh = -1;
      return r;
    },
    meter() {
      let wheel = null, wheelAt = 0, crank = -1, crankAt = 0, quiet = 0, kmh = 0, cadence = -1;
      return b => {
        if (!b || b.length < 4) return null;
        const v = new DataView(b.buffer, b.byteOffset, b.length), f = v.getUint16(0, true), r = { watts: Math.max(0, v.getInt16(2, true)), cadence: -1, kmh: -1 }; let i = 4;
        if (r.watts > TOP_WATTS) r.watts = -1;
        try {
          if (f & 1) i += 1;
          if (f & 4) i += 2;
          if (f & 16) {
            const n = v.getInt32(i, true), at = v.getUint16(i + 4, true); i += 6;
            if (wheel !== null && wheel >= 0) { const t = n - wheel | 0, dt = at - wheelAt & 65535; if (t > 0 && t < 200 && dt > 0) { const s = t * 2.1 * 2048 / dt * 3.6; if (s <= TOP_KMH) kmh = s; } else if (r.watts === 0) kmh = 0; }
            wheel = n; wheelAt = at; r.kmh = kmh;
          }
          if (f & 32) {
            const n = v.getUint16(i, true), at = v.getUint16(i + 2, true);
            if (crank >= 0) { const t = n - crank & 65535, dt = at - crankAt & 65535; if (t > 0 && t < 20 && dt > 0) { const rpm = Math.round(t * 61440 / dt); if (rpm <= TOP_CADENCE) { cadence = rpm; quiet = 0; } } else if (++quiet > 3) cadence = 0; }
            crank = n; crankAt = at; r.cadence = cadence;
          }
        } catch (e) { /* the power is still good */ }
        return r;
      };
    },
    problem(kind, b) {
      if (!b || b.length < 3) return null;
      const bad = kind === FTMS ? b[0] === 0x80 && b[2] !== 1 : b[0] !== 1;
      return bad ? 'command 0x' + b[1].toString(16) + ' refused, code ' + b[2] : null;
    }
  };
  const heartRate = b => { if (!b || b.length < 2 || (b[0] & 6) === 4 || (b[0] & 1 && b.length < 3)) return -1; const v = b[0] & 1 ? b[1] | b[2] << 8 : b[1]; return v > 0 && v < 255 ? v : -1; };

  // ---- workouts ----
  /* a step of a run: walk, easy, steady, tempo, fast or hill. The number is only how tall and what colour it is drawn */
  const EFFORT = { w: 50, e: 70, s: 82, t: 95, f: 115, h: 100 }, RUN_WORD = { w: 'Walk', e: 'Easy', s: 'Steady', t: 'Tempo', f: 'Fast', h: 'Hill' };
  function plan(name, note, text) {
    const steps = []; let total = 0;
    const add = (t, repeats) => {
      let pos = 0;
      for (const m of t.matchAll(/(\d+)x\(([^()]*)\)|(\d+):(\d\d)@(free|test|([westfh])(\d+(?:\.\d+)?)(?:\/(\d+(?:\.\d+)?))?|(\d+(?:\.\d+)?)(?:-(\d+(?:\.\d+)?))?)/g)) {
        if (t.slice(pos, m.index).trim()) throw Error("Can't read: " + t.slice(pos, m.index));
        pos = m.index + m[0].length;
        if (m[1]) { const n = +m[1]; if (!repeats || n < 1 || n > 60) throw Error('Bad repeat'); for (let i = 0; i < n; i++) add(m[2], false); }
        else { const s = { seconds: m[3] * 60 + +m[4], erg: m[5] !== 'free' && m[5] !== 'test' && !m[6], test: m[5] === 'test', run: m[6] || '', from: 0, to: 0 }; if (s.seconds < 5) throw Error('Step too short'); if (s.erg) { s.from = +m[9]; s.to = m[10] === undefined ? s.from : +m[10]; } else if (s.run) { s.kmh = +m[7]; s.incline = +(m[8] || 0); s.effort = EFFORT[s.run]; if (s.kmh < 2 || s.kmh > 25 || s.incline > 15) throw Error('Target out of range'); } steps.push(s); }
      }
      if (t.slice(pos).trim()) throw Error("Can't read: " + t.slice(pos));
    };
    add(text.trim(), true); if (!steps.length) throw Error('Empty workout');
    steps.forEach((s, i) => {
      s.start = total; total += s.seconds; const first = !i, last = i === steps.length - 1, p = Math.max(s.from, s.to);
      s.label = s.run ? (first && !last ? 'Warm-up' : last && !first ? 'Cool-down' : RUN_WORD[s.run]) : s.test ? 'FTP test' : !s.erg ? (first && last ? 'Free ride' : 'Hard effort') : first && !last && p < 76 ? 'Warm-up' : last && !first && p <= 60 ? 'Cool-down'
        : p < 56 ? 'Recovery' : p < 76 ? 'Endurance' : p < 88 ? 'Tempo' : p < 95 ? 'Sweet spot' : p < 106 ? 'Threshold' : p < 121 ? 'VO2 max' : 'Sprint';
    });
    const indexAt = t => steps.findIndex(s => t < s.start + s.seconds);
    return { name, note, text, steps, total, indexAt, percentAt(t) { const s = steps[indexAt(t)]; return !s || !s.erg ? 0 : s.from + (s.to - s.from) * (s.seconds <= 1 ? 0 : (t - s.start) / (s.seconds - 1)); } };
  }
  const LIBRARY = [
    ['Free ride', 'The trainer follows the hills. Use your gears.', '180:00@free'],
    ['Easy spin 45 min', 'Recovery. Light pressure, smooth cadence.', '5:00@45-55 35:00@55 5:00@50'],
    ['Endurance 60 min', 'Steady zone 2. You should be able to talk.', '10:00@50-65 45:00@65 5:00@50'],
    ['Endurance 90 min', 'Steady zone 2. You should be able to talk.', '10:00@50-65 75:00@65 5:00@50'],
    ['Endurance 2 h', 'Long zone 2 ride. Eat and drink as you would outside.', '10:00@50-65 105:00@65 5:00@50'],
    ['Tempo 3 x 10 min', 'Comfortably hard, with 3 min easy between.', '10:00@50-70 3x(10:00@85 3:00@48) 5:00@50'],
    ['Tempo 4 x 8 min', 'Comfortably hard, with 3 min easy between.', '10:00@50-70 4x(8:00@85 3:00@48) 5:00@50'],
    ['Sweet spot 3 x 12 min', 'Just under threshold, with 4 min easy between.', '10:00@50-70 3x(12:00@90 4:00@50) 5:00@50'],
    ['Threshold 4 x 8 min', 'At your FTP, with 4 min easy between.', '12:00@50-75 4x(8:00@100 4:00@50) 6:00@50'],
    ['Over-unders 3 x 9 min', 'Alternates just under and just over FTP.', '12:00@50-75 3x(2:00@95 1:00@105 2:00@95 1:00@105 2:00@95 1:00@105 5:00@50) 5:00@50'],
    ['VO2 max 5 x 3 min', 'Very hard, with 3 min easy between.', '12:00@50-75 5x(3:00@115 3:00@50) 8:00@50'],
    ['Speed play 6 x 1 min', 'Short and controlled. A light session.', '10:00@50-70 6x(1:00@98 2:00@48) 10:00@50'],
    ['Sprints 8 x 15 s', 'Short bursts, full recovery.', '15:00@50-75 8x(0:15@150 2:45@50) 6:00@50'],
    ['FTP test 20 min', 'On fresh legs. ERG is off for the two hard efforts, so use your gears. FTP = 95% of your 20-minute average.', '15:00@50-65 3x(1:00@88 1:00@48) 5:00@48 5:00@free 10:00@48 20:00@test 10:00@50']
  ];

  /* on a treadmill there is one thing to do: run. The belt itself sets speed and incline */
  const FREE_RUN = ['Free run', 'The app records your run.', '180:00@free'];
  /* guided runs (Plan.java): the screen says how fast to set the treadmill, and you set it. Speeds are shares of your 5 km pace */
  const RUNS = [
    ['Easy run', 'Relaxed running. You should be able to talk.', '5:00@W 20:00@e 5:00@W'],
    ['Run/walk', 'For beginners: one minute of easy running, one minute of walking, ten times.', '5:00@w 10x(1:00@e 1:00@w) 5:00@w'],
    ['2-minute repeats', 'Six fast blocks of 2 minutes, with 2 minutes easy after each.', '10:00@W 6x(2:00@f 2:00@e) 6:00@W'],
    ['Tempo', '20 minutes comfortably hard.', '10:00@W 20:00@t 5:00@W'],
    ['Rolling hills', 'Six 2-minute hills at 5% incline, with 2 minutes flat after each. You slow down on the hills so the effort stays steady.', '10:00@W 6x(2:00@h 2:00@e) 6:00@W'],
    ['Pyramid', 'Fast for 1, 2, 3, 2 and 1 minutes, with easy running between.', '10:00@W 1:00@f 2:00@e 2:00@f 2:00@e 3:00@f 2:00@e 2:00@f 2:00@e 1:00@f 5:00@W'],
    ['Build-up run', 'Ten minutes easy, ten steady, ten at tempo.', '10:00@e 10:00@s 10:00@t 5:00@W']
  ];
  /* v: your 5 km speed in km/h. nudge: steps of 2% up or down. W in the list above is the warm-up jog */
  function runPlans(v, nudge) {
    const k = 1 + (nudge || 0) * .02, at = x => (Math.round(Math.max(2, Math.min(25, x * k)) * 10) / 10).toFixed(1);
    const step = { w: 'w' + at(Math.min(5.5, v * .5)), W: 'e' + at(v * .72), e: 'e' + at(v * .79), s: 's' + at(v * .86), t: 't' + at(v * .92), f: 'f' + at(v), h: 'h' + at(v * .75) + '/5' };
    return RUNS.map(([name, note, text]) => [name, note, text.replace(/@([wWestfh])/g, (m, c) => '@' + step[c])]);
  }
  /* your 5 km speed from a recent 5 km time ("25:00") or else a comfortable running speed in km/h; 0 when neither reads */
  function runSpeed(time, easy) {
    const m = String(time).trim().match(/^(\d{1,2})(?::([0-5]\d))?$/); if (m) { const s = m[1] * 60 + +(m[2] || 0); return s >= 13 * 60 && s <= 75 * 60 ? 18000 / s : 0; }
    const e = parseFloat(String(easy).replace(',', '.')); return !String(time).trim() && e >= 4 && e <= 18 ? e / .79 : 0;
  }
  const clock = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  /* what the screen says during a guided run; null otherwise. kmh: your speed now */
  function coach(p, pos, kmh) {
    const i = p.indexAt(pos), s = p.steps[i]; if (!s || !s.run) return null;
    const hills = p.steps.some(x => x.incline > 0), n = p.steps[i + 1], left = s.start + s.seconds - pos, off = kmh - s.kmh;
    const what = n && n.kmh.toFixed(1) + ' km/h' + (hills ? ', incline ' + n.incline + '%' : '') + ' for ' + clock(n.seconds), soon = !!n && left <= 10;
    return { target: s.kmh.toFixed(1), you: Math.max(0, kmh).toFixed(1), say: kmh < .3 ? '' : Math.abs(off) < .35 ? 'On target' : off < 0 ? 'Speed up' : 'Slow down', incline: hills ? 'Incline ' + s.incline + '%' : '', soon, next: !n ? 'Last step' : (soon ? 'In ' + left + ' s: ' : 'Next: ') + what };
  }
  // ---- a treadmill, or a foot pod or watch that broadcasts running speed (Treadmill.java). The app only listens. km/h, or -1 ----
  const running = v => v <= TOP_RUN_KMH ? v : -1;
  const beltSpeed = b => b.length < 4 || b[0] & 1 ? -1 : running((b[2] | b[3] << 8) / 100), podSpeed = (b, percent) => b.length < 4 ? -1 : running((b[1] | b[2] << 8) / 256 * 3.6 * percent / 100);
  const pace = kmh => { if (!(kmh >= 1)) return '–'; const s = Math.round(3600 / kmh); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  // ---- ERG: eases the load in, and backs off when cadence collapses ----
  function erg() {
    let waiting, share, pedalled, slow, fine; const e = { backedOff: false };
    const watts = t => clamp(Math.round(t * share), 0, MAX_WATTS);
    e.restart = () => { waiting = true; share = 0; pedalled = slow = fine = 0; e.backedOff = false; }; e.restart();
    /* once a second while pedalling; watts, or -1 to let go */
    e.next = (target, cadence) => {
      const spinning = cadence < 0 || cadence >= 55;
      if (waiting) { pedalled++; if (!(spinning && pedalled >= 2) && pedalled < 8) return -1; waiting = false; share = .5; }
      else if (e.backedOff) { fine = spinning ? fine + 1 : 0; if (fine < 2) return watts(target); e.backedOff = false; slow = 0; }
      else { slow = cadence >= 0 && cadence < 40 ? slow + 1 : 0; if (slow >= 4) { e.backedOff = true; fine = 0; share = .5; } else if (share < 1) share = Math.min(1, share + .1); }
      return watts(target);
    };
    return e;
  }

  // ---- speed and place on the route, from watts and hills ----
  const shelter = gap => !(gap > .5) || gap >= 12 ? 0 : gap <= 3 ? .3 : .3 * (12 - gap) / 9;
  const CDA = .32, WALK = 1.2, air = h => 1.225 * Math.pow(1 - 2.25577e-5 * clamp(h, 0, 6000), 4.2559), WIND = air(0) * CDA; // thinner air the higher you are
  const race = key => /^tremblant(\.|$)/.test(key); // race mode is for the triathlon course

  // ---- the velodrome (Track.java): 250 m on the black line, two straights and two bends of 22 m radius, eased in and out over 15 m ----
  const LAP = 250, G = 9.81, BOARDS = .002, TALL = 1.1, onTrack = key => /^velodrome(\.|$)/.test(key); // rolling resistance of the wooden floor; height of the rider's weight above it
  const bend = d => { const m = (d % 125 + 125) % 125; return clamp((11 * Math.PI + 7.5 - Math.abs(m - 62.5)) / 15, 0, 1) / 22; }; // 1 / radius
  /* leaning into a bend: the weight takes a shorter way than the wheels, sits lower, and presses harder on the floor */
  const lean = (d, v) => { const b = bend(d), t = v * v * b / G, c = 1 / Math.sqrt(1 + t * t); return { short: 1 - b * TALL * t * c, high: TALL * c, press: 1 / c, bend: b }; };
  const floorDrag = (o, a, kg, wind) => { const u = o.v * a.short; return kg * G * BOARDS * a.press + .5 * wind * u * u * (1 - o.shelter); };
  /* one step on the track for anything with d, v, shelter and lane (metres up from the black line: the longer way round) */
  function lapRoll(o, dt, watts, kg, wind) {
    const a = lean(o.d, o.v), u = o.v * a.short, to = o.d + o.v * dt / (1 + a.bend * o.lane), b = lean(to, o.v);
    const w = u + (Math.max(0, watts) * .975 / Math.max(u, WALK) - floorDrag(o, a, kg, wind)) / kg * dt - G * (b.high - a.high) / Math.max(u, 3);
    o.v = clamp(w / b.short, 0, 25); o.d = to;
  }
  function world(key, name, h, lim, start) {
    if (h.length < 2 || lim.length !== h.length || !h.concat(lim).every(Number.isFinite)) throw Error('Bad route');
    const STEP = 5, track = onTrack(key), at = (a, d) => { const f = clamp(d / STEP, 0, a.length - 1.001), i = Math.floor(f); return a[i] + (a[i + 1] - a[i]) * (f - i); };
    const w = { key, name, length: (h.length - 1) * STEP, clock: 0, work: 0, began: 0, whole: false, d: 0, v: 0, laps: 0, shelter: 0, lane: 0, height: (d = w.d) => at(h, d), wind: () => air(at(h, w.d)) * CDA,
      twin() { const t = world(key, name, h, lim, w.d); t.v = w.v; return t; },
      slope() { const a = Math.max(0, w.d - 12), b = Math.min(w.length, w.d + 12); return 100 * (at(h, b) - at(h, a)) / (b - a); },
      again() { w.d = 0; w.v = 4; w.shelter = 0; w.laps++; w.clock = w.work = w.began = 0; w.whole = true; }, seek(d) { w.d = clamp(d || 0, 0, w.length); w.v = 0; w.shelter = 0; w.clock = w.work = w.began = 0; w.whole = w.d < 30; },
      /* where a ride is, to go on after a crash: written down with the ride, and read back */
      place: () => [w.d, w.clock, w.work, w.began, w.laps, w.whole ? 1 : 0, w.key], restore(p) { w.seek(p[0]); w.clock = p[1]; w.work = p[2]; w.began = p[3]; w.laps = p[4]; w.whole = !!p[5]; },
      /* a whole lap from start to finish: its time in seconds with the pauses, the time moving, and average watts; or null */
      lap: now => w.finished() && w.whole ? { secs: Math.round(Math.max(w.clock, w.began ? (now - w.began) / 1000 : 0)), moving: Math.round(w.clock), w: Math.round(w.work / Math.max(1, w.clock)), len: w.length } : null, finished: () => w.d >= w.length,
      /* metres to a friend's wheel ahead, 0 when they aren't ahead. age: how old their d and v are; mine: how long ago your own position was moved on (seconds). Both are rolled on to the same moment, or the one in front looks behind. 2 m to get into a slipstream, half a metre to stay: no flicker side by side */
      wheel(theirD, theirV, age, mine) { const gap = theirD + theirV * clamp(age, 0, 3) - w.d - w.v * clamp(mine, 0, 3); return gap > (w.shelter > 0 ? .5 : 2) && gap < 60 ? gap : 0; },
      /* in the slipstream: once a second, with the metres to the rider ahead (0: nobody) */
      follow(gap) { w.shelter += ((w.v > 3 ? shelter(gap) : 0) - w.shelter) * .5; if (w.shelter < .01) w.shelter = 0; },
      load(kg) { return (track ? -.1 : w.slope()) /* a wooden floor rolls easier */ - 100 * .5 * w.wind() * w.v * w.v * w.shelter / (kg * G); },
      ride(sec, watts, kg) {
        const dt = .1;
        for (let i = 0, n = Math.round(sec / dt); i < n && !w.finished(); i++) {
          w.roll(dt, watts, kg); w.clock += dt; w.work += Math.max(0, watts) * dt;
        }
        if (w.finished()) w.v = 0;
      },
      /* on a treadmill: the belt's speed moves you, whatever the hill */
      run(sec, kmh) { w.v = clamp(kmh / 3.6, 0, 25); const t = w.finished() ? 0 : w.v > 0 ? Math.min(sec, (w.length - w.d) / w.v) : sec; w.d = Math.min(w.length, w.d + w.v * t); w.clock += t; if (w.finished()) w.v = 0; },
      roll(dt, watts, kg) {
        if (track) { lapRoll(w, dt, watts, kg, w.wind()); w.d = Math.min(w.length, w.d); return; }
        const power = Math.max(0, watts) * .975, drag = kg * G * (CRR + Math.sin(Math.atan(w.slope() / 100))) + .5 * w.wind() * w.v * w.v * (1 - w.shelter); let to = w.v + (power / Math.max(w.v, WALK) - drag) / kg * dt;
        if (power < drag * WALK) to = Math.max(to, power / drag); // too steep for this power at walking pace: go on at the slower speed it can hold, instead of stopping for good
        w.v = clamp(to, 0, 25); const m = at(lim, w.d + w.v * 1.6); if (w.v > m) w.v = Math.max(m, w.v - 3 * dt); w.d = Math.min(w.length, w.d + w.v * dt);
      },
      /* seconds from here to the finish at this power, riding alone; -1 when it would take longer than a day */
      toFinish(watts, kg) { const t = w.twin(); for (let i = 0; i < 172800; i++) { if (t.finished()) return Math.floor(i / 2); t.roll(.5, watts, kg); } return -1; } };
    w.seek(start); return w;
  }

  // ---- the ghost rider: now and then it comes up from behind and rides a little harder than your average, for a minute or two (Ghost.java) ----
  const REST = 0, COMING = 1, RACE = 2, LEAVING = 3;
  function ghost(dice, warmUp) {
    let clock = 0, work = 0, wait = warmUp, r = null, met = false, away = false, said = 0;
    const last = (w, others) => others.reduce((d, o) => Math.abs(o[0] - w.d) < 100 ? Math.min(d, o[0]) : d, w.d); // the last rider of the bunch around you
    const g = { state: REST, watts: 0, ftp: 0 /* of the rider whose app moves it; 0: not known */, left: 0, won: false, guest: false, d: () => r ? r.d : 0, v: () => r ? r.v : 0,
      cancel() { if (g.state === REST) return; if (g.state === RACE) wait = 3600; if (g.state === COMING) wait = 600; g.state = REST; r = null; g.guest = false; },
      /* a friend's app has brought it: state, seconds left, metres, m/s and watts as sent. racing: false to only see it ride past */
      follow(w, sec, power, state, left, d, v, watts, racing) {
        clock += sec; work += Math.max(0, power) * sec; wait = 3600; const was = g.guest ? g.state : REST; if (!g.guest) { g.guest = true; met = g.won = false; said = 0; r = w.twin(); }
        g.state = state; g.left = left; r.d = d; r.v = v; g.watts = watts;
        if (state === COMING) { if (met || !racing || Math.abs(w.d - d) > 150) return ''; met = true; return 'coming'; }
        if (state === RACE) return met && was === COMING ? 'race' : '';
        said -= sec; if (was !== RACE || !met) return ''; g.won = w.d >= d; said = 10; return g.won ? 'won' : 'lost';
      },
      unfollow() { if (g.guest) g.cancel(); },
      /* once a second, after the ride itself; tells what begins: 'coming', 'race', 'won', 'lost' or ''. others: metres and watts of your friends on this road */
      step(w, sec, power, kg, allowed, others = []) {
        clock += sec; work += others.reduce((a, o) => a + o[1], Math.max(0, power)) / (others.length + 1) * sec; wait -= sec;
        if (!allowed || w.finished() || g.state !== REST && Math.abs(w.d - r.d) > 400 && !(g.state >= RACE && w.d > r.d)) { g.cancel(); return ''; } // out of reach behind you in a race is not gone: you are beating him
        if (g.state === REST) {
          const average = work / clock; // not near the start or finish, not down a hill, and not while you are taking it easy
          if (wait > 0 || w.d < 1500 || w.length - w.d < 3500 || w.height(w.d + 1000) < w.height() - 10 || w.v < 2 || average < 50 || power < average * .6) return '';
          g.state = COMING; const push = average + 45 + 10 * dice(); g.watts = Math.round(g.ftp > 0 ? Math.min(push, Math.max(average + 20, g.ftp * 1.15)) : push); /* about 50 W harder, never much over your FTP */ g.left = Math.round(60 + 60 * dice()); r = w.twin(); r.d = last(w, others) - 30; met = true; return 'coming';
        }
        if (g.state === COMING) { const to = last(w, others); r.v = w.v + clamp((to - r.d) * .25, 1, 3); r.d += r.v * sec; if (r.d < to - 1) return ''; if (r.d < to + 5) r.d = to; r.v = w.v; g.state = RACE; return 'race'; }
        g.left -= sec;
        if (g.state === RACE) { r.ride(sec, g.watts, kg); const ahead = w.d - r.d; if (g.left > 0 && (others.length || ahead < 40 && ahead > -60)) return ''; g.won = ahead >= 0; g.state = LEAVING; away = !g.won || others.some(o => o[0] < r.d && r.d - o[0] < 500); g.left = away ? 40 : 25; said = 10; wait = 3600 + 600 * dice(); /* about one visit an hour */ return g.won ? 'won' : 'lost'; }
        said -= sec; r.v = !away ? Math.max(0, w.v - 3) : Math.min(w.v + 6, Math.max(w.v, r.v) + .5 * sec); // beaten by everybody, it drops back; otherwise it speeds up and is gone in the distance
        r.d = clamp(r.d + r.v * sec, 0, r.length); if (g.left <= 0) g.cancel(); return '';
      },
      text(w) {
        if (!met) return ['', ''];
        if (g.state === COMING) return ['Silvio is behind you', 'Get ready: ' + g.watts + ' W for ' + hms(g.left)];
        if (g.state === RACE) { const m = Math.round(w.d - r.d); return ['Beat Silvio', g.watts + ' W · ' + hms(Math.ceil(g.left)) + ' left · ' + (m === 0 ? 'side by side' : m > 0 ? 'you lead by ' + m + ' m' : -m + ' m behind')]; }
        return g.state === LEAVING && g.won && said > 0 ? ['You beat Silvio!', 'Silvio will be back.'] : ['', '']; // when it won, nothing: it just rides away
      } };
    return g;
  }

  // ---- the runner's challenger, Christian: about once an hour a little faster than you were running, for a minute or two. Kept as the metres between you, so a 400 m track works too (Chaser.java) ----
  function chaser(dice, warmUp) {
    let wait = warmUp, ran = 0, recent = 0, said = 0;
    const c = { state: REST, kmh: 0, gap: 0 /* metres ahead of you; below nought: behind */, v: 0, left: 0, won: false,
      cancel() { if (c.state === REST) return; if (c.state === RACE) wait = 3600; if (c.state === COMING) wait = 600; c.state = REST; },
      d(w) { const at = w.d + c.gap; return w.loop ? at - Math.floor(at / w.length) * w.length : clamp(at, 0, w.length); }, laps: w => w.loop ? Math.floor((w.d + c.gap) / w.length) : 0,
      /* once a second, after the run itself; tells what begins: 'coming', 'race', 'won', 'lost' or '' */
      step(w, sec, allowed) {
        const you = w.v; ran += you * sec; if (you > 0) recent = recent === 0 ? you : recent + (you - recent) * Math.min(1, sec / 20); wait -= sec;
        if (!allowed || !w.loop && w.finished()) { c.cancel(); return ''; }
        if (c.state === REST) { // warmed up, jogging or faster and not slowing down, and with room to finish before the end
          if (wait > 0 || ran < 300 || recent < 1.9 || you < recent * .92 || !w.loop && (w.d < 50 || w.length - w.d < 700)) return '';
          c.state = COMING; c.kmh = Math.min(25, Math.round((recent * 3.6 + .4 + .4 * dice()) * 10) / 10); /* a button press or a few */ c.left = Math.round(60 + 60 * dice()); c.gap = -20; c.v = you; c.won = false; return 'coming';
        }
        const pace = c.kmh / 3.6;
        if (c.state === COMING) { c.v = Math.max(you, pace) + clamp(-c.gap * .15, .4, 1.8); c.gap += (c.v - you) * sec; if (c.gap < -.5) return ''; if (c.gap < 5) c.gap = 0; c.v = pace; c.state = RACE; return 'race'; }
        c.left -= sec;
        if (c.state === RACE) { c.v = pace; c.gap += (c.v - you) * sec; if (c.left > 0 && c.gap < 40 && c.gap > -60) return ''; c.won = c.gap <= 1; c.state = LEAVING; c.left = c.won ? 25 : 60; said = 10; wait = 3600 + 600 * dice(); /* about one visit an hour */ return c.won ? 'won' : 'lost'; }
        said -= sec; c.v = c.won ? Math.max(0, you - .8) : Math.min(you + 2, Math.max(you, c.v) + .2 * sec); // beaten, he drops back; otherwise he picks up speed and is gone
        c.gap += (c.v - you) * sec; if (c.left <= 0) c.cancel(); return '';
      },
      text() {
        const speed = c.kmh.toFixed(1) + ' km/h';
        if (c.state === COMING) return ['Christian is behind you', 'Get ready: ' + speed + ' for ' + hms(c.left)];
        if (c.state === RACE) { const m = Math.round(-c.gap); return ['Beat Christian', speed + ' · ' + hms(Math.ceil(c.left)) + ' left · ' + (m === 0 ? 'side by side' : m > 0 ? 'you lead by ' + m + ' m' : -m + ' m behind')]; }
        return c.state === LEAVING && c.won && said > 0 ? ['You beat Christian!', 'Christian will be back.'] : ['', '']; // when he won, nothing: he just runs away
      } };
    return c;
  }

  // ---- the race on the velodrome: seven rivals as strong as your FTP says you are (Track.java) ----
  const ROLLING = 0, RACING = 1, DONE = 2, WHEEL = 2.3, FIELD = ['Kenji', 'Lucia', 'Jonas', 'Priya', 'Tomas', 'Ingrid', 'Mateo'], FORM = [1.04, 1, .97, .94, .91, .88, .84];
  const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
  function track(ftp, dice) {
    let clock = 0, lap = -1, was = 0, seen = 0, turn = 0, surges = [];
    const t = { state: ROLLING, field: [], place: 0, surge: false, gap: 0,
      /* the seven around you, three ahead and four behind; also after a crash, in the middle of a race */
      line(w) {
        lap = w.laps; was = w.d; seen = w.clock; clock = 0; turn = 0; w.lane = 0; t.place = 0; t.surge = false; t.state = w.d < LAP ? ROLLING : w.finished() ? DONE : RACING;
        const order = FORM.map((f, i) => [dice(), i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        t.field = order.map(([, i], k) => ({ name: FIELD[i], id: i, form: FORM[i] * (.98 + .04 * dice()), kick: 170 + 90 * dice(), d: w.d + WHEEL * (k < 3 ? 3 - k : 2 - k), v: w.v, shelter: 0, lane: 0, watts: 0, swing: false, at: -1 }));
        surges = [6, 12, 18].map(l => (l + 4 * dice()) * LAP);
      },
      /* metres to the wheel ahead of you, 0 when there is none */
      ahead(w) { let g = 0; for (const r of t.field) { const e = r.d - w.d; if (e > .5 && e < 60 && (!g || e < g)) g = e; } return g; },
      stop() { for (const r of t.field) r.v = r.watts = 0; },
      /* once a second, after your own second. racing: false in a workout, then they only ride along. Tells what begins: 'gun', 'surge', 'bell', 'won', 'done' or '' */
      step(w, sec, kg, racing, drafting) {
        if (lap !== w.laps || Math.abs(w.d - was) > 60 || !t.field.length) t.line(w);
        const from = was, used = Math.max(.05, w.clock - seen), old = t.state; was = w.d; seen = w.clock; let news = '';
        for (let i = 0, n = Math.round(sec * 10); i < n; i++) { const f = Math.min(1, (i + 1) * .1 / used); move(w, from + (w.d - from) * f, kg, racing, drafting); }
        const togo = w.length - w.d;
        if (!racing) { t.state = ROLLING; t.surge = false; return ''; }
        if (t.state === ROLLING && w.d >= LAP) { t.state = RACING; news = 'gun'; }
        if (t.state === RACING) {
          const lead = Math.max(w.d, ...t.field.map(r => r.d)), s = surges.some(x => lead > x && lead < x + 330); if (s && !t.surge) news = 'surge'; t.surge = s; if (from < w.length - LAP && togo <= LAP) news = 'bell';
          t.place = 1 + t.field.filter(r => r.d > w.d).length;
          if (w.finished()) { const mine = clock - n10(sec) + Math.min(used, sec); t.place = 1 + t.field.filter(r => r.at >= 0 && r.at < mine).length; const first = Math.min(...t.field.map(r => r.at < 0 ? 1e9 : r.at)); t.gap = t.place > 1 ? mine - first : w.length - Math.max(...t.field.map(r => Math.min(r.d, w.length))); t.state = DONE; news = t.place === 1 ? 'won' : 'done'; }
        }
        return news;
      },
      /* two lines for the screen */
      text(w) {
        const n = Math.ceil((w.length - w.d) / LAP), go = n + (n === 1 ? ' lap' : ' laps') + ' to go';
        if (t.state === ROLLING) return ['Rolling lap', 'The race starts when you pass the line'];
        if (t.state === DONE) return t.place === 1 ? ['You won the race!', t.gap < .1 ? 'By the width of a tyre' : 'By ' + t.gap.toFixed(1) + ' m'] : ['You came ' + nth(t.place) + ' of 8', t.gap.toFixed(1) + ' s behind the winner'];
        const a = t.field.filter(r => r.d > w.d).map(r => r.d - w.d), b = t.field.filter(r => r.d <= w.d).map(r => w.d - r.d), m = a.length ? Math.round(Math.max(...a)) + ' m to the front' : 'You are on the front, in the wind: ' + Math.round(Math.min(...b)) + ' m ahead';
        return [nth(t.place || 1) + ' of 8 · ' + (n === 1 ? 'last lap!' : go), t.surge ? 'The pace goes up. Stay on the wheel!' : m];
      } };
    const n10 = sec => Math.round(sec * 10) / 10;
    /* what the front of the race rides, as a share of FTP. Behind somebody you need about a quarter less */
    const pace = togo => togo < 2 * LAP ? 1.18 : togo < 5 * LAP ? 1.1 : 1.02;
    const cruise = (watts, kg, wind) => { let a = 0, b = 25; for (let i = 0; i < 24; i++) { const v = (a + b) / 2; if (watts * .975 > v * (kg * G * BOARDS + .5 * wind * v * v)) a = v; else b = v; } return a; };
    /* a tenth of a second for all seven; me: where you are by then */
    function move(w, me, kg, racing, drafting) {
      const dt = .1, wind = w.wind(), going = racing && t.state === RACING, less = drafting ? 1 : .8, F = t.field, you = { d: me, v: w.v, lane: w.lane, you: true }, all = F.concat([you]); clock += dt; turn += dt;
      const lead = Math.max(...all.map(r => r.d)), chase = lead - Math.max(...F.map(r => r.d)) > 8 ? 1.05 : 1, front = ftp * less * (t.surge ? Math.max(1.18, pace(w.length - lead)) : pace(w.length - lead)) * chase, slow = cruise(front, kg, wind) - .7;
      const first = F.reduce((a, r) => r.swing || a && a.d > r.d ? a : r, null); // the one at the front takes a turn of about a lap, then swings up the banking and drops to the back
      if (going && turn > 24 && first && first.d > me && w.length - lead > 5 * LAP) { first.swing = true; turn = 0; }
      for (const r of F) {
        const togo = w.length - r.d, dash = going && togo < r.kick; let wheel = null, last = true;
        for (const o of all) { if (o === r) continue; const g = o.d - r.d; if (g < -.5 && g > -14 && !o.swing) last = false; if (g > .3 && g < 30 && !o.swing && (!going || o.v > slow) && (!wheel || o.d < wheel.d)) wheel = o; }
        if (r.swing && last || r.swing && w.length - lead < 5 * LAP) r.swing = false;
        let near = 0; for (const o of all) { const g = o.d - r.d; if (o !== r && g > .5 && (!near || g < near)) near = g; }
        r.shelter += ((r.v > 3 && !r.swing ? shelter(near) : 0) - r.shelter) * .05;
        const a = lean(r.d, r.v), u = r.v * a.short, hold = floorDrag(r, a, kg, wind) * u / .975, to = v => hold + kg * Math.max(u, WALK) * (v - r.v) * 1.2; let p;
        if (togo <= 0) p = ftp * .4;
        else if (dash) p = ftp * less * r.form * 1.4;
        else if (!going) p = clamp(to(wheel ? wheel.v + .5 * (wheel.d - r.d - WHEEL) : w.v + .4 * (me + 3 * WHEEL - r.d)), 0, 900);
        else if (r.swing) p = clamp(to(cruise(front, kg, wind) - 1.1), 0, front);
        else if (wheel) p = clamp(to(wheel.v + .5 * (wheel.d - r.d - WHEEL)), 0, ftp * less * r.form * (togo < 2 * LAP ? 1.15 : togo < 5 * LAP ? 1.2 : 1.4));
        else p = Math.min(front, ftp * less * r.form * (lead - r.d > 30 ? 1 : 1.3));
        r.watts = p; const x = r.d; lapRoll(r, dt, p, kg, wind); if (x < w.length && r.d >= w.length) r.at = clock - dt * (r.d - w.length) / Math.max(.1, r.d - x);
      }
      lanes(all, dt); w.lane = you.lane;
    }
    /* nobody rides through anybody: whoever is down on the black line stays there, and the others go round higher up */
    function lanes(all, dt) {
      const put = []; for (const r of all.slice().sort((a, b) => b.d + (b.lane < .45 ? 2.5 : 0) - a.d - (a.lane < .45 ? 2.5 : 0))) {
        let l = r.swing ? 1.8 : 0; while (l < 4.5 && put.some(q => Math.abs(q[0].d - r.d) < 2 && Math.abs(q[1] - l) < .8)) l += .9; put.push([r, l]);
      }
      for (const [r, l] of put) r.lane += clamp(l - r.lane, -.8 * dt, 1.4 * dt);
    }
    return t;
  }

  // ---- a recorded ride. Sample: [time ms, watts, cadence, km/h, metres, heart rate, target, second of the workout, altitude or null] ----
  const GAP = 5;
  function stats(S) {
    let ws = 0, cs = 0, cn = 0, hs = 0, hn = 0; const r = { count: S.length, maxWatts: 0, maxCadence: -1, maxHr: -1, maxKmh: 0 };
    for (const s of S) { ws += Math.max(0, s[1]); r.maxWatts = Math.max(r.maxWatts, s[1]); r.maxKmh = Math.max(r.maxKmh, s[3]); if (s[2] > 0) { cs += s[2]; cn++; r.maxCadence = Math.max(r.maxCadence, s[2]); } if (s[5] > 0) { hs += s[5]; hn++; r.maxHr = Math.max(r.maxHr, s[5]); } }
    r.kj = Math.round(ws / 1000); r.avgWatts = S.length ? Math.round(ws / S.length) : 0; r.avgCadence = cn ? Math.round(cs / cn) : -1; r.avgHr = hn ? Math.round(hs / hn) : -1; return r;
  }
  function summary(S) {
    const r = stats(S), last = S[S.length - 1]; r.movingS = S.length; r.distM = last[4]; r.elapsedS = Math.max(S.length, Math.floor((last[0] - S[0][0]) / 1000) + 1); r.ascentM = 0; r.hills = false;
    S.forEach((s, i) => { if (s[8] == null) return; r.hills = true; const b = i ? S[i - 1][8] : s[8]; if (b != null && s[8] > b && s[8] - b <= 3 + .4 * (s[4] - S[i - 1][4])) r.ascentM += s[8] - b; /* back to the start of the route is no climb */ });
    let win = 0, sum = 0, n = 0; S.forEach((s, i) => { win += Math.max(0, s[1]); if (i >= 30) win -= Math.max(0, S[i - 30][1]); if (i >= 29) { sum += (win / 30) ** 4; n++; } });
    r.normWatts = n ? Math.round((sum / n) ** .25) : r.avgWatts; return r;
  }
  /* the most watts held for this many seconds without a pause, or -1. One sample is one second of riding */
  function best(S, seconds) {
    let sum = 0, most = -1;
    for (let i = 0, from = 0; i < S.length; i++) {
      if (i && S[i][0] - S[i - 1][0] > GAP * 1000) { from = i; sum = 0; }
      sum += Math.max(0, S[i][1]); if (i - from >= seconds) sum -= Math.max(0, S[i - seconds][1]);
      if (i - from >= seconds - 1) most = Math.max(most, sum);
    }
    return most < 0 ? -1 : Math.round(most / seconds);
  }
  /* what a lap that began at this moment adds up to; -1 when there is none */
  function lapFigures(S, began) { const q = S.filter(s => s[0] > began), t = stats(q); return { w5: best(q, 300), w20: best(q, 1200), hr: t.avgHr, cad: t.avgCadence }; }
  /* average power of a completed FTP test effort, or -1 */
  function testWatts(p, S) { for (const s of p.steps) if (s.test) { const q = S.filter(x => x[7] >= s.start && x[7] < s.start + s.seconds); if (q.length >= s.seconds - 5) return stats(q).avgWatts; } return -1; }

  // ---- Garmin FIT file ----
  const CRC = [0, 0xCC01, 0xD801, 0x1400, 0xF001, 0x3C00, 0x2800, 0xE401, 0xA001, 0x6C00, 0x7800, 0xB401, 0x5000, 0x9C01, 0x8801, 0x4400];
  const crc = (c, b) => { let t = CRC[c & 15]; c = c >> 4 & 0xFFF; c ^= t ^ CRC[b & 15]; t = CRC[c & 15]; c = c >> 4 & 0xFFF; return c ^ t ^ CRC[b >> 4 & 15]; };
  function fit(ride, tz) {
    const S = ride.samples, p = plan(ride.plan[0], ride.plan[1], ride.plan[2]), r = summary(S), out = [], E = 0, U1 = 2, U2 = 0x84, U4 = 0x86, defs = {};
    const put = (v, n) => { v = Math.round(v); if (v < 0) v += 2 ** (8 * n); for (let i = 0; i < n; i++) { out.push(v % 256); v = Math.floor(v / 256); } };
    const def = (l, g, f) => { defs[l] = f; out.push(0x40 | l, 0, 0); put(g, 2); out.push(f.length); for (const x of f) out.push(...x); };
    const rec = (l, ...v) => { if (v.length !== defs[l].length) throw Error('field count'); out.push(l); v.forEach((x, i) => put(x, defs[l][i][1])); };
    const ts = ms => Math.floor(ms / 1000) - 631065600, u8 = v => v > 0 && v < 255 ? v : 255, sp = k => clamp(Math.round(k / 3.6 * 1000), 0, 0xFFFE), run = !!ride.run, sport = run ? 1 : 2, sub = r.hills ? 58 : run ? 1 : 6, no = x => run ? 0xFFFF : x /* a run has no power */, start = ts(S[0][0]), end = ts(S[S.length - 1][0]);
    def(0, 0, [[0, 1, E], [1, 2, U2], [2, 2, U2], [3, 4, 0x8C], [4, 4, U4]]); rec(0, 4, 255, 1, Math.max(1, Math.floor(S[0][0] / 1000) % 2 ** 32), start);
    def(1, 21, [[253, 4, U4], [0, 1, E], [1, 1, E]]);
    def(2, 20, [[253, 4, U4], [5, 4, U4], [6, 2, U2], [3, 1, U1], [4, 1, U1], [7, 2, U2], ...(r.hills ? [[2, 2, U2]] : [])]);
    def(3, 19, [[254, 2, U2], [253, 4, U4], [2, 4, U4], [7, 4, U4], [8, 4, U4], [9, 4, U4], [0, 1, E], [1, 1, E], [25, 1, E], [39, 1, E], [15, 1, U1], [16, 1, U1], [17, 1, U1], [18, 1, U1], [19, 2, U2], [20, 2, U2], [13, 2, U2], [14, 2, U2]]);
    rec(1, start, 0, 0);
    let laps = 0, from = 0, step = p.indexAt(S[0][7]);
    const lap = to => { const q = S.slice(from, to + 1), t = stats(q), a = S[from], b = S[to], m = b[4] - (from ? S[from - 1][4] : 0), tm = t.count * 1000; rec(3, laps++, ts(b[0]), ts(a[0]), Math.max(tm, b[0] - a[0] + 1000), tm, Math.max(0, Math.round(m * 100)), 9, 1, sport, sub, u8(t.avgHr), u8(t.maxHr), u8(t.avgCadence), u8(t.maxCadence), no(t.avgWatts), no(t.maxWatts), sp(m / t.count * 3.6), sp(t.maxKmh)); };
    S.forEach((s, i) => {
      const k = p.indexAt(s[7]); if (k !== step) { lap(i - 1); from = i; step = k; }
      if (i && Math.floor((s[0] - S[i - 1][0]) / 1000) > GAP) { rec(1, ts(S[i - 1][0]), 0, 4); rec(1, ts(s[0]), 0, 0); }
      const v = [ts(s[0]), Math.round(s[4] * 100), sp(s[3]), u8(s[5]), u8(s[2]), no(clamp(s[1], 0, 0xFFFE))]; if (r.hills) v.push(s[8] == null ? 65535 : clamp(Math.round((s[8] + 500) * 5), 0, 0xFFFE)); rec(2, ...v);
    });
    lap(S.length - 1); rec(1, end, 0, 4);
    def(4, 18, [[253, 4, U4], [2, 4, U4], [7, 4, U4], [8, 4, U4], [9, 4, U4], [0, 1, E], [1, 1, E], [5, 1, E], [6, 1, E], [16, 1, U1], [17, 1, U1], [18, 1, U1], [19, 1, U1], [20, 2, U2], [21, 2, U2], [14, 2, U2], [15, 2, U2], [34, 2, U2], [45, 2, U2], [48, 4, U4], [22, 2, U2], [25, 2, U2], [26, 2, U2]]);
    rec(4, end, start, r.elapsedS * 1000, r.movingS * 1000, Math.round(r.distM * 100), 8, 1, sport, sub, u8(r.avgHr), u8(r.maxHr), u8(r.avgCadence), u8(r.maxCadence), no(r.avgWatts), no(r.maxWatts), sp(r.distM / r.movingS * 3.6), sp(r.maxKmh), no(r.normWatts), ride.ftp > 0 ? ride.ftp : 65535, run ? 0xFFFFFFFF : r.kj * 1000, r.hills ? Math.round(r.ascentM) : 65535, 0, laps);
    def(5, 34, [[253, 4, U4], [0, 4, U4], [1, 2, U2], [2, 1, E], [3, 1, E], [4, 1, E], [5, 4, U4]]); rec(5, end, r.movingS * 1000, 1, 0, 26, 1, end + tz);
    const n = out.length, f = new Uint8Array(n + 16); f.set([14, 0x20, 2132 & 255, 2132 >> 8, n & 255, n >> 8 & 255, n >> 16 & 255, n >>> 24, 46, 70, 73, 84]);
    let c = 0; for (let i = 0; i < 12; i++) c = crc(c, f[i]); f[12] = c & 255; f[13] = c >> 8; f.set(out, 14); c = 0; for (let i = 0; i < n + 14; i++) c = crc(c, f[i]); f[n + 14] = c & 255; f[n + 15] = c >> 8; return f;
  }

  /* what was typed or pasted -> the group's address. A server address alone gets a new group code. */
  function invite(typed, random) {
    let t = String(typed).trim(); const h = t.match(/#join=(.+)$/); if (h) try { t = decodeURIComponent(h[1]); } catch (e) { return null; }
    const m = t.match(/^(https:\/\/[A-Za-z0-9.-]+(?::\d+)?)(?:\/r\/([A-Z0-9]{8,16}))?\/?$/); if (!m) return null; if (m[2]) return m[1] + '/r/' + m[2];
    const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; return m[1] + '/r/' + Array.from(random(10), b => abc[b % 32]).join('');
  }
  const hms = s => { s = Math.max(0, Math.floor(s)); const p = n => String(n).padStart(2, '0'); return (s >= 3600 ? Math.floor(s / 3600) + ':' + p(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ':' + p(s % 60); };
  /* one saved ride as the ride record takes it (server/ride_history.py): day, world, whether a lap was finished during it,
     metres, metres climbed, seconds, ride or run, and nothing else. laps: when laps were finished, in seconds */
  function record(r, laps) {
    const s = r.samples; if (!s || !s.length) return null;
    const d = new Date(r.start), two = n => String(n).padStart(2, '0'), from = r.start / 1000 - 5, to = s[s.length - 1][0] / 1000 + 5;
    let up = 0; // as on the phone: back to the start of the route is no climb
    for (let i = 0; i < s.length; i++) { const h = s[i][8]; if (h === null || h === undefined) continue; const b = i && s[i - 1][8] !== null ? s[i - 1][8] : h; if (h > b && h - b <= 3 + .4 * (s[i][4] - s[i - 1][4])) up += h - b; }
    const o = { date: d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()), done: laps.some(at => at >= from && at <= to), m: Math.round(s[s.length - 1][4]), up: Math.round(up), secs: s.length, run: !!r.run };
    if (r.course) o.course = /^(own|pack)/.test(r.course) ? 'own' : r.course; // a route you added is never named
    else if (r.course === undefined && r.name !== (r.plan || [])[0]) o.name = r.name; // saved before rides noted the world's id
    return o;
  }
  /* The shared history (live/account.js) seen from one device. mine: record() of each ride saved here, oldest first, null allowed.
     cloud: {rides, removed}, lines of [day, world, finished, m, climbed, seconds, run].
     others: rides only other devices have, shaped like record(); gone: which of mine were removed somewhere (true in that place) */
  function shared(mine, cloud) {
    const day = d => Date.parse(d + 'T00:00:00Z') / 864e5;
    const take = (list, o) => { const i = list.findIndex(l => l[3] === o.m && l[5] === o.secs && (l[6] === 1) === o.run && Math.abs(day(l[0]) - day(o.date)) <= 1); return i < 0 ? false : !!list.splice(i, 1); };
    const rides = (cloud.rides || []).slice(), removed = (cloud.removed || []).slice();
    const gone = mine.map(o => !!o && !take(rides, o) && take(removed, o));
    return { gone, others: rides.map(l => ({ date: l[0], course: l[1] === 'other' ? 'own' : l[1], done: l[2] === 1, m: l[3], up: l[4], secs: l[5], run: l[6] === 1 })) };
  }
  return { record, shared, MAX_WATTS, TACX, FTMS, WAHOO, FEC, SMART, heartRate, plan, LIBRARY, FREE_RUN, runPlans, runSpeed, coach, beltSpeed, podSpeed, pace, erg, world, WIND, air, race, onTrack, track, bend, ghost, chaser, shelter, stats, summary, lapFigures, testWatts, fit, invite, hms, clamp };
})();
if (typeof module !== 'undefined') module.exports = CORE;
