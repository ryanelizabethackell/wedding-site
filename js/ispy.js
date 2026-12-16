/* I Spy: drag the mementos around, tap one to see what it is.
   The clue line asks for one piece at a time; tap the right one to tick it off.
   Positions and progress are remembered on this device only. */
(function () {
  var wall = document.querySelector('.wall');
  if (!wall) return;
  var pieces = Array.prototype.slice.call(wall.querySelectorAll('.pc'));
  var caps = {};
  Array.prototype.forEach.call(wall.querySelectorAll('.cap'), function (c) { caps[c.getAttribute('data-for')] = c; });
  var clueEl = document.getElementById('clue');
  var countEl = document.getElementById('count');
  var KEY = 'ispy-v1';
  var mq = window.matchMedia('(max-width:900px)');
  var reduce = window.matchMedia('(prefers-reduced-motion:reduce)').matches;
  var state = { found: [], seen: [], pos: { d: {}, m: {} }, clue: null };
  var topZ = 30;

  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s && s.pos) state = { found: s.found || [], seen: s.seen || [], pos: { d: s.pos.d || {}, m: s.pos.m || {} }, clue: s.clue || null };
    } catch (e) {}
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

  function mode() { return mq.matches ? 'm' : 'd'; }
  // one design unit in screen pixels (the wall is 1240 units wide on laptop, 350 on phone)
  function unit() { return wall.getBoundingClientRect().width / (mq.matches ? 350 : 1240); }
  function byId(id) { for (var i = 0; i < pieces.length; i++) if (pieces[i].dataset.id === id) return pieces[i]; return null; }

  function place(pc) {
    var p = state.pos[mode()][pc.dataset.id] || [0, 0];
    [pc, caps[pc.dataset.id]].forEach(function (el) { if (el) { el.style.setProperty('--dx', p[0]); el.style.setProperty('--dy', p[1]); } });
    pc.style.setProperty('--r', p[2] || 0);
  }
  function placeAll() { pieces.forEach(place); }

  function paint() {
    pieces.forEach(function (pc) {
      var id = pc.dataset.id, f = state.found.indexOf(id) > -1, s = f || state.seen.indexOf(id) > -1;
      pc.classList.toggle('found', f);
      pc.classList.toggle('seen', s);
      if (caps[id]) { caps[id].classList.toggle('found', f); caps[id].classList.toggle('seen', s); }
      pc.setAttribute('aria-label', s ? pc.dataset.label + (f ? ', found' : '') : 'a memento. press to see what it is');
    });
    countEl.textContent = state.found.length + ' of ' + pieces.length + ' found';
  }

  var typing = null;
  function type(text) {
    clearInterval(typing);
    if (reduce) { clueEl.textContent = text; return; }
    var i = 0; clueEl.textContent = '';
    typing = setInterval(function () {
      clueEl.textContent = text.slice(0, ++i);
      if (i >= text.length) clearInterval(typing);
    }, 34);
  }

  function nextClue(skipCurrent) {
    var left = pieces.filter(function (pc) { return state.found.indexOf(pc.dataset.id) < 0; });
    if (!left.length) { state.clue = null; type('everything. nicely spotted.'); save(); return; }
    var pool = left.length > 1 && skipCurrent ? left.filter(function (pc) { return pc.dataset.id !== state.clue; }) : left;
    var pick = pool[Math.floor(Math.random() * pool.length)];
    state.clue = pick.dataset.id;
    type(pick.dataset.clue);
    save();
  }

  function tap(pc) {
    var id = pc.dataset.id;
    pc.style.zIndex = ++topZ;   // bring it forward so its caption is readable
    if (state.seen.indexOf(id) < 0) state.seen.push(id);
    if (state.clue === id && state.found.indexOf(id) < 0) {
      state.found.push(id);
      paint(); bump(pc, 'yes');
      setTimeout(function () { nextClue(false); }, reduce ? 0 : 650);
    } else {
      paint();
      if (state.found.indexOf(id) < 0 && state.clue) bump(pc, 'no');
    }
    flash(id);
    save();
  }
  // show the caption briefly, then fade it so it never sits over other pieces
  var capTimers = {};
  function flash(id) {
    var c = caps[id]; if (!c) return;
    Object.keys(caps).forEach(function (k) { if (k !== id) { caps[k].classList.remove('show'); clearTimeout(capTimers[k]); } });
    c.classList.add('show');
    clearTimeout(capTimers[id]);
    capTimers[id] = setTimeout(function () { c.classList.remove('show'); }, 1600);
  }
  function bump(pc, cls) {
    pc.classList.remove('yes', 'no'); void pc.offsetWidth; pc.classList.add(cls);
    setTimeout(function () { pc.classList.remove(cls); }, 700);
  }

  /* ── dragging ── */
  function clamp(pc, dx, dy) {
    var u = unit(), w = wall.getBoundingClientRect(), r = pc.getBoundingClientRect();
    var cur = state.pos[mode()][pc.dataset.id] || [0, 0];
    var left = (r.left - w.left) / u - cur[0], top = (r.top - w.top) / u - cur[1];   // resting position, in units
    var W = w.width / u, H = w.height / u, pw = r.width / u, ph = r.height / u, m = mq.matches ? 14 : 40;
    dx = Math.max(-left - m, Math.min(W - left - pw + m, dx));
    dy = Math.max(-top - m, Math.min(H - top - ph + m, dy));
    return [Math.round(dx * 10) / 10, Math.round(dy * 10) / 10];
  }
  function lift(pc) { pc.style.zIndex = ++topZ; pc.classList.add('held'); }
  function drop(pc) { pc.classList.remove('held'); save(); }
  function moveTo(pc, start, px, py) {
    var u = unit();
    var p = clamp(pc, start[0] + px / u, start[1] + py / u);
    p[2] = start[2] || 0;
    state.pos[mode()][pc.dataset.id] = p; place(pc);
  }

  pieces.forEach(function (pc) {
    // mouse and pen: drag straight away, a click without movement is a tap
    pc.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch' || e.button > 0) return;
      e.preventDefault();
      var sx = e.clientX, sy = e.clientY, moved = false, start = (state.pos[mode()][pc.dataset.id] || [0, 0]).slice();
      pc.setPointerCapture(e.pointerId); lift(pc);
      function mv(ev) {
        if (!moved && Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) < 5) return;
        moved = true; moveTo(pc, start, ev.clientX - sx, ev.clientY - sy);
      }
      function up() {
        pc.removeEventListener('pointermove', mv); pc.removeEventListener('pointerup', up); pc.removeEventListener('pointercancel', up);
        drop(pc); if (!moved) tap(pc);
      }
      pc.addEventListener('pointermove', mv); pc.addEventListener('pointerup', up); pc.addEventListener('pointercancel', up);
    });

    // touch: a quick tap reveals, press and hold picks the piece up (so the page can still scroll)
    var t = null;
    pc.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) return;
      var p = e.touches[0];
      t = { x: p.clientX, y: p.clientY, held: false, moved: false, start: (state.pos[mode()][pc.dataset.id] || [0, 0]).slice() };
      t.timer = setTimeout(function () { if (t) { t.held = true; lift(pc); if (navigator.vibrate) { try { navigator.vibrate(8); } catch (err) {} } } }, 170);
    }, { passive: true });
    pc.addEventListener('touchmove', function (e) {
      if (!t) return;
      var p = e.touches[0], dx = p.clientX - t.x, dy = p.clientY - t.y;
      if (t.held) { e.preventDefault(); t.moved = true; moveTo(pc, t.start, dx, dy); }
      else if (Math.abs(dx) + Math.abs(dy) > 8) { clearTimeout(t.timer); t = null; }   // it's a scroll
    }, { passive: false });
    function end(e) {
      if (!t) return;
      clearTimeout(t.timer);
      var wasHeld = t.held, moved = t.moved; t = null;
      if (wasHeld) drop(pc);
      if (!moved && e.type === 'touchend') { e.preventDefault(); tap(pc); }
    }
    pc.addEventListener('touchend', end); pc.addEventListener('touchcancel', end);
    pc.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    // keyboard: enter or space to look, arrows to nudge
    pc.addEventListener('keydown', function (e) {
      var k = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[e.key];
      if (k) {
        e.preventDefault();
        var cur = state.pos[mode()][pc.dataset.id] || [0, 0];
        var np = clamp(pc, cur[0] + k[0], cur[1] + k[1]); np[2] = cur[2] || 0;
        state.pos[mode()][pc.dataset.id] = np; place(pc); pc.style.zIndex = ++topZ; save();
      } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(pc); }
    });
  });

  /* shuffle: toss every piece into a random spot on the wall, a little crooked */
  function animate() { wall.classList.add('anim'); setTimeout(function () { wall.classList.remove('anim'); }, 650); }
  function shuffle() {
    var m = mode(), u = unit(), w = wall.getBoundingClientRect(), W = w.width / u, H = w.height / u;
    var cols = mq.matches ? 3 : 6, rows = Math.ceil(pieces.length / cols), cells = [], i, j, t;
    for (i = 0; i < cols * rows; i++) cells.push(i);
    for (i = cells.length - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = cells[i]; cells[i] = cells[j]; cells[j] = t; }
    var zs = pieces.map(function (_, k) { return k; });
    for (i = zs.length - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = zs[i]; zs[i] = zs[j]; zs[j] = t; }
    pieces.forEach(function (pc, k) {
      var bx = parseFloat(pc.style.getPropertyValue(m === 'm' ? '--mx' : '--x')) || 0, by = parseFloat(pc.style.getPropertyValue(m === 'm' ? '--my' : '--y')) || 0;
      var pw = pc.offsetWidth / u, ph = pc.offsetHeight / u, c = cells[k];
      var tx = (c % cols + .5) * W / cols - pw / 2 + (Math.random() - .5) * W / cols * .6;
      var ty = (Math.floor(c / cols) + .5) * H / rows - ph / 2 + (Math.random() - .5) * H / rows * .6;
      tx = Math.max(0, Math.min(W - pw, tx)); ty = Math.max(0, Math.min(H - ph - 24, ty));
      state.pos[m][pc.dataset.id] = [Math.round(tx - bx), Math.round(ty - by), Math.round((Math.random() - .5) * 14)];
      pc.style.zIndex = 30 + zs[k];
    });
    topZ = 30 + pieces.length;
    animate(); placeAll(); save();
  }

  document.getElementById('skip').addEventListener('click', function () { nextClue(true); });
  document.getElementById('shuffle').addEventListener('click', shuffle);
  document.getElementById('reset').addEventListener('click', function () {
    state = { found: [], seen: [], pos: { d: {}, m: {} }, clue: null };
    pieces.forEach(function (pc) { pc.style.zIndex = ''; });
    animate(); placeAll(); paint(); nextClue(false);
  });
  if (mq.addEventListener) mq.addEventListener('change', placeAll); else if (mq.addListener) mq.addListener(placeAll);

  load(); placeAll(); paint();
  var cur = state.clue && byId(state.clue);
  if (cur && state.found.indexOf(state.clue) < 0) type(cur.dataset.clue); else nextClue(false);
})();
