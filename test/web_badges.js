// The badge rules (tools/world_badges.js): node test/web_badges.js
const assert = require('assert'), fs = require('fs'), vm = require('vm'), rd = f => fs.readFileSync(__dirname + '/../tools/' + f, 'utf8');
const ctx = { window: {}, addEventListener() { }, console, localStorage: { getItem: () => null, setItem() { } } };
vm.createContext(ctx); vm.runInContext(rd('world_picker_data.js') + rd('world_badges.js') + ';this.B=BADGES;this.D=PICKER_DATA', ctx);
const B = ctx.B, ride = (date, m, more) => Object.assign({ date, done: false, m, up: 0, secs: 3600, run: false }, more);
const get = (rides, id, now) => B.compute(rides, now || '2027-01-20').find(b => b.id === id);

for (const id of Object.keys(ctx.D.rides)) assert(B.NAMES[id], 'no name for ' + id);
// monthly: one ride, then the month's total; nothing from before 2027
assert.strictEqual(get([ride('2026-12-31', 60000)], 'ride:one:50').state, 'none');
assert.strictEqual(get([ride('2027-01-02', 60000)], 'ride:one:50').state, 'shine');
assert.strictEqual(get([ride('2027-01-02', 60000), ride('2027-01-03', 40000)], 'ride:total:100').at, '2027-01-03');
assert.strictEqual(get([ride('2027-01-31', 60000), ride('2027-02-01', 40000)], 'ride:total:100', '2027-02-02').state, 'none');
assert.strictEqual(get([ride('2027-01-02', 60000)], 'ride:one:50', '2027-04-02').state, 'shine');
assert.strictEqual(get([ride('2027-01-02', 60000)], 'ride:one:50', '2027-04-03').state, 'dim');
// riding and running stay apart
assert.strictEqual(get([ride('2027-01-02', 60000, { run: true })], 'ride:one:50').state, 'none');
assert.strictEqual(get([ride('2027-01-02', 21100, { run: true })], 'run:one:21.1').state, 'shine');
// lifetime takes past rides, and serious distance
const long = Array.from({ length: 50 }, (_, i) => ride('2026-03-01', 100000));
assert.strictEqual(get(long, 'ride:life:5000').at, '2026-03-01');
assert.strictEqual(get(long, 'ride:life:10000').state, 'none');
// routes: finishes for riding, distance for running, and the track by laps
const park = ctx.D.rides.parkway.km * 1000, done = d => ride(d, park, { done: true, course: 'parkway' });
assert.strictEqual(get([done('2026-12-01')], 'ride:route:parkway').level, 1);
assert.strictEqual(get([1, 2, 3, 4, 5].map(i => done('2027-01-0' + i)), 'ride:route:parkway').level, 5);
assert.strictEqual(get([ride('2027-01-02', park, { course: 'parkway' })], 'ride:route:parkway').level, 0);
assert.strictEqual(get([ride('2027-01-02', 8000, { run: true, course: 'parkway' }), ride('2027-01-03', 8000, { run: true, course: 'parkway' })], 'run:route:parkway').level, 1);
assert.strictEqual(get([ride('2027-01-02', 4000, { run: true, course: 'athens' })], 'run:laps:10').level, 10);
assert.strictEqual(get([ride('2027-01-02', park, { done: true, name: 'Cartier Parkway' })], 'ride:route:parkway').level, 1);
// what the ride just saved earned, once
const first = ride('2027-01-02', 52000, { fresh: true });
assert.deepStrictEqual(Array.from(B.earned([first]), b => b.id).sort(), ['ride:one:10', 'ride:one:50']);
assert.deepStrictEqual(Array.from(B.earned([ride('2027-01-01', 52000), first]), b => b.id), ['ride:total:100']);
assert.strictEqual(B.earned([ride('2027-01-02', 52000)]).length, 0);
console.log('Badges: OK');
