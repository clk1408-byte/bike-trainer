/* The move to gpxrideworld.com. A browser keeps rides and settings per address, so they have to be handed over: this page opens
   move.html on the new one and passes everything across. It stays quiet until the new address really serves the app (moved.json),
   and the old address goes on working, so anyone can move whenever they like and nothing is deleted. */
addEventListener('DOMContentLoaded', () => {
  const NEW = location.hostname === 'clk1408-byte.github.io' ? 'https://gpxrideworld.com/' : '', panel = document.getElementById('setup');
  if (!panel) return;
  if (location.hostname === 'gpxrideworld.com') { // on the new address: a way back for someone who hasn't brought their things
    let had = false; try { had = !!localStorage.getItem('biketrainer.moved'); } catch (e) { }
    if (!had) { const p = document.createElement('p'); p.className = 'hint'; p.id = 's-old'; p.innerHTML = 'Used GPX Ride World at its old address? <a href="https://clk1408-byte.github.io/bike-trainer/docs/">Bring your rides and settings over</a>.'; panel.querySelector('.in').append(p); }
    addEventListener('storage', e => { if (e.key === 'biketrainer.moved' && !JSON.parse(App.state()).riding) location.reload(); }); // another tab here must not write its old settings back
    return;
  }
  if (!NEW) return;
  const origin = new URL(NEW).origin, box = document.createElement('div'); box.id = 's-move'; box.hidden = true;
  box.innerHTML = '<b></b> <span role="status"></span><div><button class="main"></button> <button class="txt" hidden>Copy them over again</button></div>';
  const [title, said] = [box.querySelector('b'), box.querySelector('span')], [main, again] = box.querySelectorAll('button'), name = origin.replace(/^https?:\/\//, '');
  const away = () => { try { return !!localStorage.getItem('biketrainer.away'); } catch (e) { return false; } };
  function paint() {
    const a = away(); title.textContent = a ? 'Your rides and settings are at ' + name + '.' : 'GPX Ride World has moved to ' + name + '.';
    said.textContent = a ? '' : 'Bring your rides, laps and settings with you. Nothing is deleted here.'; main.textContent = a ? 'Open ' + name : 'Move my rides and settings'; again.hidden = !a;
  }
  /* everything one database holds */
  const read = (base, stores) => new Promise((ok, no) => {
    const q = indexedDB.open(base, 1); q.onupgradeneeded = () => stores.forEach(([s, o]) => q.result.createObjectStore(s, o)); q.onerror = () => no(q.error);
    q.onsuccess = () => { const d = q.result, names = stores.map(s => s[0]), t = d.transaction(names, 'readonly'), got = names.map(s => [t.objectStore(s).getAllKeys(), t.objectStore(s).getAll()]);
      t.oncomplete = () => { d.close(); ok(got.map(([k, v]) => v.result.map((x, i) => [k.result[i], x]))); }; t.onerror = t.onabort = () => no(t.error); };
  });
  async function everything() {
    const local = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^(biketrainer|gpxride)\./.test(k) && !/^biketrainer\.(away|moved)$/.test(k)) local[k] = localStorage.getItem(k); }
    const [rides, active] = await read('biketrainer', [['rides', { keyPath: 'start' }], ['active', { autoIncrement: true }]]), [packs] = await read('rides', [['packs']]);
    return { gpx: 'data', local, rides: rides.map(x => x[1]), active: active.map(x => x[1]), packs };
  }
  let win = null;
  function move() {
    win = open(NEW + 'move.html', '_blank');
    said.textContent = win ? 'Moving… keep both windows open.' : 'Your browser blocked the new window. Allow pop-ups for this page and press again.';
  }
  addEventListener('message', async e => {
    if (!win || e.source !== win || e.origin !== origin || !e.data) return;
    if (e.data.gpx === 'ready') { try { win.postMessage(await everything(), origin); } catch (x) { said.textContent = 'This browser could not read your rides. Nothing was moved.'; App.log().push('move: ' + x); } }
    else if (e.data.gpx === 'done') { win = null; try { localStorage.setItem('biketrainer.away', Date.now()); } catch (x) { } paint(); said.textContent = 'Done.'; }
    else if (e.data.gpx === 'failed') { win = null; said.textContent = 'The move did not work: ' + e.data.why + ' Everything is still here.'; }
  });
  main.onclick = () => away() ? location.assign(NEW) : move(); again.onclick = move;
  fetch(NEW + 'moved.json', { cache: 'no-store', redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer' })
    .then(r => r.json()).then(j => { if (j.app !== 'gpx-ride-world') return; window.movedTo = name; paint(); panel.querySelector('header').after(box); box.hidden = false; }).catch(() => { }); // not there yet
});
