/* DigitalAdvero — snow.js
   Winter: gentle snow over the whole page, a thin snowy ground at the bottom of the screen and a 3D snowman who lives on it.
   He walks along the bottom of the device screen (not of the page), leaves footprints, waves now and then and looks at the
   mouse. He is clumsy: he stumbles, trips over his own boots, slips, walks into the edge of the screen and loses his hat. Visitors can pick him up, swing him around and throw him: he dangles from the hand, falls, bounces and walks on.
   The model is in snowman.js; without WebGL a flat drawing is used instead.
   Shows only in winter (1 December – end of February), never for "reduce motion", and rests while the tab is in the
   background or the hidden story is open. */
(function () {
  "use strict";
  var month = new Date().getMonth();
  if (!(month === 11 || month === 0 || month === 1)) return;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var doc = document, html = doc.documentElement, body = doc.body;
  var cv = doc.createElement("canvas"), ctx = cv.getContext && cv.getContext("2d");
  if (!ctx) return;
  cv.className = "snow";
  cv.setAttribute("aria-hidden", "true");
  body.appendChild(cv);

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  /* ---------- snowflakes ---------- */
  var W = 0, H = 0, dpr = 1, flakes = [], prints = [], bits = [];
  var sprite = doc.createElement("canvas"), sctx = sprite.getContext("2d");
  sprite.width = sprite.height = 32;
  (function () {
    var g = sctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.45, "rgba(255,255,255,.75)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    sctx.fillStyle = g;
    sctx.fillRect(0, 0, 32, 32);
  })();
  function flake(anywhere) {
    var z = Math.random();
    return {
      x: Math.random() * W, y: anywhere ? Math.random() * H : -10 - Math.random() * 40, z: z,
      r: z < 0.88 ? 0.9 + z * 2 : 4 + Math.random() * 5,          // a few big soft ones in front
      vy: 22 + z * 46, amp: 8 + Math.random() * 22, ph: Math.random() * 6.28, fq: 0.4 + Math.random() * 0.7,
      a: z < 0.88 ? 0.55 + z * 0.4 : 0.22 + Math.random() * 0.18
    };
  }
  // snow that flies up when he lands
  function puff(x, y, power) {
    for (var i = 0, n = Math.round(6 + power * 16); i < n; i++) {
      var a = rnd(-Math.PI, 0), v = rnd(30, 90 + power * 190);
      bits.push({ x: x + rnd(-14, 14), y: y, vx: Math.cos(a) * v * 1.25, vy: Math.sin(a) * v * 0.75, r: rnd(1.4, 4.2), age: 0, life: rnd(0.45, 0.95), g: 620 });
    }
  }
  // gold leaf that comes off the bow on the headline (bow.js)
  var GOLD = ["#f6dc8b", "#e2ae3a", "#c98a1e", "#fff1bf"];
  function gold(x, y, n, wide) {
    for (var i = 0; i < n && bits.length < 160; i++) {
      var a = rnd(-Math.PI * 0.95, -Math.PI * 0.05), v = rnd(40, 250);
      bits.push({ x: x + rnd(-wide, wide), y: y + rnd(-8, 8), vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: rnd(1.2, 3.1), age: 0, life: rnd(2.4, 5), g: 150, gold: GOLD[i % 4], rot: rnd(0, 6.28), spin: rnd(-7, 7), ph: rnd(0, 6.28) });
    }
  }
  doc.addEventListener("da:gold", function (e) { var d = e.detail || {}; gold(d.x, d.y, d.n || 20, d.w || 20); kick(); });

  /* ---------- the snowman: what he is made of on the page ---------- */
  var SVG = '<svg class="sm" viewBox="0 0 90 120" focusable="false"><g class="sm-body"><path d="M33 63 13 50m6 4-5-9m5 9-9 1M57 63l20-13m-6 4 5-9m-5 9 9 1" fill="none" stroke="#5a3f2e" stroke-width="2.6" stroke-linecap="round"/>' +
    '<ellipse cx="36" cy="113" rx="8" ry="4.6" fill="#e14a12"/><ellipse cx="55" cy="113" rx="8" ry="4.6" fill="#e14a12"/><circle cx="45" cy="91" r="22" fill="#f1f1f2"/><circle cx="45" cy="62" r="16" fill="#f6f6f6"/><circle cx="45" cy="33" r="13" fill="#fff"/>' +
    '<path d="M31 46q14 7 28 0l.5 5.5q-14.500 7-29 0zM37 49l-7 19 7.500 1L42 51z" fill="#ff5a1f"/><path d="m52 34 15 2.500-15 2.100z" fill="#ff8a1f"/><g fill="#151515"><circle cx="42" cy="30" r="1.700"/><circle cx="50" cy="30" r="1.700"/><circle cx="48" cy="60" r="1.900"/><circle cx="48" cy="68" r="1.900"/><rect x="32" y="19" width="26" height="3.600" rx="1.600" fill="#333"/><rect x="36.500" y="4" width="17" height="16" rx="2" fill="#333"/></g><path d="M36.500 14.500h17v3.400h-17z" fill="#ff5a1f"/></g></svg>';
  function el(tag, cls, parent) { var d = doc.createElement(tag); d.className = cls; parent.appendChild(d); return d; }
  var box = el("div", "snowman is-away", body);
  box.setAttribute("aria-hidden", "true");
  var shadow = el("i", "sm-shadow", box), man = el("div", "sm-man", box), model = null, gcv = null, alive = false;
  var hit = el("div", "sm-hit", box), say = el("div", "sm-say", box);
  say.textContent = "Uhvati me!";
  var HALF = 2.35, MID = 0.72, FOOT = 0.66;             // the same numbers as in snowman.js
  function flat() { if (gcv) man.removeChild(gcv); gcv = model = null; man.innerHTML = SVG; box.classList.add("is-flat"); arrive(); }
  function arrive() {                                   // walks in from the left
    alive = true;
    box.classList.remove("is-away");
    fit();
    s.x = -1.3 * U; s.y = floor(); s.rest = performance.now() + 9500; s.oops = performance.now() + 3600;
    // draw the speech bubble once off-screen, so it appears without a hitch later
    say.style.transform = "translate3d(-300px,-200px,0)"; say.classList.add("is-on");
    setTimeout(function () { say.classList.remove("is-on"); }, 400);
  }
  // he comes when the headline and the bow (bow.js) have had their moment
  function invite() { setTimeout(function () {
    if (window.DA_Snowman) { gcv = el("canvas", "sm-gl", man); model = window.DA_Snowman(gcv); }
    if (!model) flat();
  }, 2200); }
  if (window.DA_REVEALED) invite(); else doc.addEventListener("da:reveal", invite);

  /* ---------- the snowman: how he moves ----------
     (x, y) is the centre of his lowest snowball in px; y = 0 is the bottom edge of the screen and up is negative.
     He is heavy at the bottom, so he hangs from the hand like a pendulum and rights himself like a roly-poly toy. */
  var G = 2500, U = 37, GY = -5;
  var s = { state: "walk", x: 90, y: 0, vx: 0, vy: 0, a: 0, w: 0, dir: 1, until: 0, rest: 0, phase: 0, yaw: 1, yv: 0,
            st: 1, sv: 0, hat: 0, hv: 0, tilt: 0, legs: 0, eyes: 1, blink: 2, mouth: 0, head: [0, 0, 0], arm: { l: [0, 0], r: [0, 0] }, wind: [0, 0], amt: 1, half: 0,
            k: 120, c: 9, wob: 0, mill: 0, dizzy: 0, nod: 0, nodEnd: 0, slide: 0, oops: 0, n: 0, fd: 1, kind: "", tries: 0, lastv: 0, polite: false };
  var hand = null, mouse = { x: -1e4, y: -1e4, t: -1e4 }, base = 0, caught = false, told = 0;
  // how low he can get: he rests on the big snowball, or on his hat when he is upside down
  function floor(a) { return GY - U * Math.max(FOOT, 0.3 - 1.98 * Math.cos(a || 0)); }
  function go(state, ms, now) { s.state = state; s.until = now + ms; }

  function size() {
    var w = window.innerWidth, h = window.innerHeight;
    if (w === W && h === H) return;
    var first = !W;
    W = w; H = h;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var n = Math.round(clamp((w * h) / (1440 * 900) * 115, 40, 150));
    if (first || Math.abs(n - flakes.length) > 20) { flakes = []; for (var i = 0; i < n; i++) flakes.push(flake(true)); }
    fit();
  }
  // his size on this screen
  function fit() {
    U = W < 700 ? 28 : H < 720 ? 33 : 37;
    var c = Math.round(HALF * U * 2), k = Math.min(window.devicePixelRatio || 1, 2);
    man.style.width = man.style.height = c + "px";
    man.style.margin = -c / 2 + "px 0 0 " + -c / 2 + "px";
    if (gcv) { gcv.width = gcv.height = Math.round(c * k); }
    hit.style.width = Math.round(U * 1.9) + "px"; hit.style.height = Math.round(U * 3.05) + "px";
    shadow.style.width = Math.round(U * 1.5) + "px";
    base = box.getBoundingClientRect().top;
    if (alive && s.state !== "held") { s.x = Math.min(s.x, W - U * 0.8); s.y = Math.min(s.y, floor()); }
  }

  function land(speed) {
    var p = clamp(speed / 1900, 0, 1);
    s.sv -= 3 + p * 9; s.hv = Math.max(s.hv, p * 5.4);
    puff(s.x, H - 6, p);
  }
  function near(v, t, rate, dt) { return v + (t - v) * (1 - Math.exp(-rate * dt)); }

  /* ---------- his little accidents ----------
     stumble: nearly falls, waves his arms and catches himself (sometimes the hat slides over his eyes)
     trip: falls flat on his face; slip: his feet shoot away and he lands on his back; bonk: walks into the edge of the screen */
  var PLAN = ["stumble", "trip", "nod", "slip", "stumble", "trip", "stumble", "slip"], LIE = 1.72;
  function mishap(kind, now) {
    s.kind = kind;
    if (kind === "nod") { s.nod = 1; s.nodEnd = now + 2300; }
    else if (kind === "stumble") { s.w += s.dir * 4.5; s.wob = 1.5; s.k = 34; s.c = 1.9; if (Math.random() < 0.5) { s.nod = 1; s.nodEnd = now + 1900; } }
    else { s.fd = kind === "slip" ? -s.dir : s.dir; s.w = s.fd * 1.1; s.wob = 0.6; go("fall", 0, now); }
    s.oops = now + rnd(7500, 13000);
  }
  function wobble(k, c) { s.k = k; s.c = c; }

  function move(now, dt) {
    var t = now / 1000, st = s.state, walk = false, yaw = 0, arms = [0, -0.35, 0, -0.35], eyes = 1, mouth = 0, legs = 0, mill = false, lean = 0, hatUp = 0;
    s.dizzy = Math.max(0, s.dizzy - 0.27 * dt); s.wob = Math.max(0, s.wob - dt);
    if (s.nod && now > s.nodEnd) { s.nod = 0; s.hv = 2.6; }
    if (st === "held") {
      // the hand pulls him along with a little give; the body swings under it
      var ax = 900 * (hand.x - hand.px) - 60 * hand.vx, ay = 900 * (hand.y - hand.py) - 60 * hand.vy;
      hand.vx += ax * dt; hand.vy += ay * dt; hand.px += hand.vx * dt; hand.py += hand.vy * dt;
      var D = Math.max(0.55 * U, hand.gy - 0.15 * U), eq = -Math.atan2(hand.gx * 0.7, D * 1.6), L = Math.max(1.1 * U, D * 1.25);
      s.w += (-(G - clamp(ay, -G * 0.7, G * 2)) / L * Math.sin(s.a - eq) + clamp(ax, -9000, 9000) / L * Math.cos(s.a - eq) - 3.2 * s.w) * dt;
      s.w = clamp(s.w, -16, 16); s.a += s.w * dt;
      s.dizzy = Math.min(1, s.dizzy + (0.27 + Math.max(0, Math.abs(s.w) - 2.5) * 0.09) * dt);   // too much swinging makes him dizzy
      hand.gy = near(hand.gy, Math.max(hand.gy, 1.15 * U), 5, dt);                      // slides down until he hangs from the chest
      var ca = Math.cos(s.a), sa = Math.sin(s.a), ox = s.x, oy = s.y;
      s.x = hand.px - (hand.gx * ca + hand.gy * sa); s.y = hand.py - (hand.gx * sa - hand.gy * ca);
      if (s.y > floor(s.a)) s.y = floor(s.a);
      if (dt > 0) { s.vx = near(s.vx, (s.x - ox) / dt, 22, dt); s.vy = near(s.vy, (s.y - oy) / dt, 22, dt); }
      yaw = clamp(hand.vx * 0.0011, -0.7, 0.7); legs = clamp((floor() - s.y) / (0.6 * U), 0, 1);
      var fl = 1 + Math.min(1, Math.abs(s.w) * 0.12);
      arms = [Math.sin(t * 9) * 0.35 * fl, 0.55 + Math.sin(t * 7.3) * 0.28 * fl, Math.sin(t * 8.2 + 2) * 0.35 * fl, 0.55 + Math.sin(t * 8.1 + 1) * 0.28 * fl];
      eyes = 1.3; mouth = 1;
    } else if (st === "air") {
      s.vy += G * dt; s.vx *= Math.exp(-0.25 * dt); s.x += s.vx * dt; s.y += s.vy * dt;
      s.w += -5 * Math.sin(s.a) * dt; s.a += s.w * dt;
      var m = U * 0.7;
      if (s.x < m) { s.x = m; s.vx = Math.abs(s.vx) * 0.5; s.w *= -0.6; } else if (s.x > W - m) { s.x = W - m; s.vx = -Math.abs(s.vx) * 0.5; s.w *= -0.6; }
      if (s.y < -H * 1.7) { s.y = -H * 1.7; s.vy = Math.max(0, s.vy); }
      if (s.y >= floor(s.a) && s.vy > 0) {
        s.y = floor(s.a); land(s.vy); s.dizzy = Math.min(1, s.dizzy + s.vy / 2600);
        if (s.vy > 420) { s.vy *= -0.34; s.vx *= 0.7; s.w = s.w * 0.4 + s.vx * 0.006; } else { s.vy = 0; wobble(105, 5.4); go("settle", 0, now); }
      }
      legs = 1; eyes = 1.35; mouth = 1; yaw = clamp(s.vx * 0.0006, -0.6, 0.6);
      arms = [Math.sin(t * 13) * 0.5, 0.95 + Math.sin(t * 15) * 0.25, Math.sin(t * 12 + 2) * 0.5, 0.95 + Math.sin(t * 14 + 1) * 0.25];
      s.hv += s.vy > 500 ? 20 * dt : 0;
    } else if (st === "fall") {
      s.w += s.fd * (4 + 30 * Math.abs(Math.sin(s.a))) * dt; s.a += s.w * dt; s.y = floor(s.a);
      s.x = clamp(s.x + s.dir * (s.kind === "slip" ? 85 : 40) * dt, U * 0.8, W - U * 0.8);
      s.phase += (s.kind === "slip" ? 5 : 20) * dt;
      yaw = s.dir * 0.8; mill = true; arms = [0, 0.35, 0, 0.35]; eyes = 1.35; mouth = 1; legs = s.kind === "slip" ? 0.7 : 0.25;
      if (s.a * s.fd >= LIE) {                                                         // splat
        s.a = s.fd * LIE; s.w = 0; s.tries = 0; s.sv -= 5; s.dizzy = Math.min(1, s.dizzy + 0.55);
        puff(s.x + s.fd * 1.4 * U, H - 6, 0.75); puff(s.x, H - 6, 0.35);
        go("down", rnd(1100, 1600), now);
      }
    } else if (st === "down") {
      // lies in the snow, the hat has rolled away; the first try to get up does not work out
      s.y = floor(s.a); yaw = s.dir * 0.8; hatUp = 1; eyes = 0.1; legs = 0.55;
      s.w += s.fd * 26 * dt; s.a += s.w * dt;
      if (s.a * s.fd >= LIE) { if (s.w * s.fd > 2.4) puff(s.x + s.fd * 1.4 * U, H - 6, 0.25); s.a = s.fd * LIE; s.w = 0; }
      if (now > s.until && s.a * s.fd >= LIE - 0.02) {
        if (!s.tries) { s.tries = 1; s.w = -s.fd * 5.2; s.until = now + 1150; }
        else { s.w = -s.fd * 5; wobble(64, 4.4); s.hv = 0.8; s.a -= s.fd * 0.03; go("settle", 0, now); }
      }
      arms = [Math.sin(t * 7) * 0.4, 0.75 + (s.tries ? Math.sin(t * 16) * 0.3 : 0), Math.sin(t * 6 + 2) * 0.4, 0.75 + (s.tries ? Math.sin(t * 15 + 1) * 0.3 : 0)];
      if (s.tries) eyes = 1.1;
    } else {
      // on his feet: heavy at the bottom, so he always comes back up
      s.a = Math.atan2(Math.sin(s.a), Math.cos(s.a));
      if (st === "walk") lean = 0.05 * Math.sin(s.phase) + 0.12 * s.dizzy * Math.sin(t * 3.4) + 0.025 * Math.sin(t * 1.7);
      if (!s.wob && st === "walk") { s.k = near(s.k, 120, 2, dt); s.c = near(s.c, 9, 2, dt); }
      s.w += (-s.k * Math.sin(s.a - lean) * (Math.abs(s.a) > 2 ? 2.2 : 1) - s.c * s.w) * dt; s.a += s.w * dt; s.y = floor(s.a);
      s.vx *= Math.exp(-3.4 * dt);
      if (st === "settle") {
        s.x = clamp(s.x + s.vx * dt + s.w * U * 0.25 * dt, U * 0.75, W - U * 0.75);
        arms = [0, 0.35 - s.a * 1.1, 0, 0.35 + s.a * 1.1]; eyes = s.kind === "bonk" ? 1.2 : 0.5; yaw = s.kind ? s.dir * 0.5 : 0;
        if (Math.abs(s.a) < 0.07 && Math.abs(s.w) < 0.45 && Math.abs(s.vx) < 14) { if (s.x > W * 0.86) s.dir = -1; else if (s.x < W * 0.14) s.dir = 1; else if (Math.abs(s.lastv || 0) > 60) s.dir = s.lastv > 0 ? 1 : -1; s.lastv = 0; s.kind = ""; go("shake", 900, now); }
      } else if (st === "shake") {                                                     // shakes the snow off
        eyes = now < s.until - 380 ? 0.1 : 1.15;
        if (now >= s.until) { go("walk", 0, now); s.rest = Math.max(s.rest, now + 3500); s.oops = Math.max(s.oops, now + rnd(5000, 9500)); }
      } else if (st === "wave") {
        yaw = s.dir * 0.12; arms = [0, -0.3, Math.sin(t * 3) * 0.1, 0.98 + Math.sin(t * 10.5) * 0.34];
        if (now >= s.until) { go("walk", 0, now); say.classList.remove("is-on"); if (Math.random() < 0.55) mishap("stumble", now); }   // waved a bit too hard
      } else {
        walk = true; yaw = s.dir * 0.98;
        // an uneven walk: hurries, slows down, staggers when he is dizzy
        var tempo = 0.72 + 0.5 * (0.5 + 0.5 * Math.sin(t * 0.9 + 1.3 * Math.sin(t * 0.37))) + (s.wob ? 0.9 : 0) + 0.35 * s.dizzy * Math.sin(t * 2.3);
        var spd = (W < 700 ? 30 : 44) * s.amt * tempo * clamp(1.15 - Math.abs(s.yaw - yaw) * 0.9, 0, 1);
        s.x += s.dir * spd * dt; s.phase += spd * dt / (0.34 * U) * Math.PI;
        var f = Math.floor(s.phase / Math.PI);
        if (f !== s.half) { s.half = f; prints.push({ x: s.x + s.dir * U * 0.05 + (f % 2 ? 1 : -1) * U * 0.10, t: now }); }
        arms = [-0.5 * Math.cos(s.phase), -0.2 + 0.12 * Math.sin(s.phase), 0.5 * Math.cos(s.phase), -0.2 - 0.12 * Math.sin(s.phase)];
        if (s.wob) { mill = true; arms = [0, 0.45, 0, 0.45]; eyes = 1.3; mouth = 0.9; }
        var edge = (s.dir > 0 ? W - s.x : s.x) / U;
        if (edge < 1.15 && s.polite) { s.dir = -s.dir; s.polite = Math.random() < 0.35; }  // sees the edge in time
        else if (edge < 0.74) {                                                          // or does not
          s.kind = "bonk"; s.w = -s.dir * 4.2; s.vx = -s.dir * 150; s.sv += 5; s.hv = 2.8; s.dizzy = 1; s.lastv = -s.dir * 100; wobble(50, 3.4); s.polite = Math.random() < 0.35;
          puff(s.x + s.dir * 0.7 * U, H - 1.2 * U, 0.12); go("settle", 0, now);
        } else if (now > s.oops && !s.wob && edge > 5) { mishap(PLAN[s.n++ % PLAN.length], now); }
        else if (now > s.rest && !s.wob && s.x > W * 0.16 && s.x < W * 0.84) {
          s.rest = now + rnd(15000, 28000); s.oops = Math.max(s.oops, now + 5000); go("wave", 3000, now);
          if (!caught && told < 3) { told++; say.classList.add("is-on"); }
        }
      }
    }
    // arms that whirl around to keep the balance
    if (mill) s.mill += 17 * dt; else s.mill = near(s.mill, Math.round(s.mill / 6.2832) * 6.2832, 9, dt);
    // body: turning, squash and stretch, the loose hat
    s.yv += (55 * (yaw - s.yaw) - 14 * s.yv) * dt; s.yaw += s.yv * dt;
    var ts = st === "air" ? 1 + Math.min(0.13, Math.abs(s.vy) / 9000) : st === "held" ? 1.05 : 1;
    s.sv += (-430 * (s.st - ts) - 15 * s.sv) * dt; s.st = clamp(s.st + s.sv * dt, 0.6, 1.28);
    if (hatUp) { s.hat = near(s.hat, 0.72, 8, dt); s.hv = 0; } else { s.hv -= 24 * dt; s.hat += s.hv * dt; if (s.hat < 0) { s.hat = 0; s.hv = s.hv < -1.4 ? -s.hv * 0.32 : 0; } }
    s.hat = Math.min(s.hat, 0.75); s.tilt = near(s.tilt, clamp(-s.w * 0.02, -0.2, 0.2) + s.hat * 0.7, 14, dt); s.slide = near(s.slide, s.nod, 11, dt);
    s.legs = near(s.legs, legs, 16, dt); s.mouth = near(s.mouth, mouth, 14, dt); s.amt = near(s.amt, walk ? 1 : 0, walk ? 5 : 12, dt);
    s.blink -= dt; if (s.blink < -0.13) s.blink = rnd(1.8, 5.2);
    s.eyes = near(s.eyes, s.blink < 0 ? 0.08 : eyes, 34, dt);
    ["l", "r"].forEach(function (k, i) { s.arm[k][0] = near(s.arm[k][0], arms[i * 2], 14, dt); s.arm[k][1] = near(s.arm[k][1], arms[i * 2 + 1], 12, dt); });
    // the head: follows a mouse that comes close, otherwise looks where he is going
    var hx = s.x + Math.sin(s.a) * 1.5 * U, hy = s.y - Math.cos(s.a) * 1.5 * U, dx = mouse.x - hx, dy = mouse.y - hy, close = now - mouse.t < 2600 && dx * dx + dy * dy < 360000 && (walk || st === "held" || st === "wave") && !s.wob;
    var ty = close ? clamp(dx / 240, -1.1, 1.1) - s.yaw : Math.sin(t * 0.7) * 0.16, tp = close ? clamp(dy / 420, -0.42, 0.2) : s.nod ? -0.22 : 0, tr = (st === "wave" ? 0.09 * Math.sin(t * 5) : 0) + 0.24 * s.dizzy * Math.sin(t * 2.9);
    if (st === "shake") { ty = Math.sin(t * 34) * 0.55; tp = 0.12; }
    s.head[0] = near(s.head[0], clamp(ty, -1, 1), st === "shake" ? 30 : 6, dt); s.head[1] = near(s.head[1], tp, 6, dt); s.head[2] = near(s.head[2], tr, 8, dt);
    // the scarf lags behind every movement
    var wx = walk || st === "wave" ? -s.dir * 0.05 * s.amt * (1 + 0.5 * Math.sin(s.phase * 2)) - s.w * 0.03 : clamp(-s.vx * 0.00042 - s.w * 0.05, -0.42, 0.42);
    s.wind[0] = near(s.wind[0], wx, 9, dt); s.wind[1] = near(s.wind[1], 0.02 + Math.abs(wx) * 0.35, 9, dt);
  }

  function pose() {
    var c = Math.cos(s.phase), n = Math.sin(s.phase), k = s.amt, p = performance.now(), b = Math.max(k, s.state === "fall" ? 0.8 : 0);
    lastPose = { roll: s.a, yaw: s.yaw, stretch: s.st, bob: Math.abs(n) * 0.06 * k, waddle: -n * 0.11 * k, step: [[0.18 * c * b, Math.max(0, -n) * 0.12 * b], [-0.18 * c * b, Math.max(0, n) * 0.12 * b]],
      legs: s.legs, kick: [s.legs * (Math.sin(s.phase + p / 95) * 0.45 - s.w * 0.05), s.legs * (Math.cos(p / 105) * 0.45 - s.w * 0.05)],
      arm: { l: [s.arm.l[0] + s.mill, s.arm.l[1]], r: [s.arm.r[0] + s.mill + (s.mill % 6.2832 > 0.01 ? 0.9 : 0), s.arm.r[1]] },
      head: s.head, hat: [s.hat, s.tilt, s.slide], eyes: s.eyes, mouth: s.mouth, wind: s.wind, dizzy: s.state === "walk" || s.state === "settle" || s.state === "shake" || s.state === "down" ? s.dizzy : 0, time: p / 1000 };
    return lastPose;
  }
  var lastPose = null;
  function place() {
    var up = MID * U, cx = s.x + Math.sin(s.a) * up, cy = s.y - Math.cos(s.a) * up, high = clamp((floor() - s.y) / (H * 0.5), 0, 1);
    if (model) { man.style.transform = "translate3d(" + cx.toFixed(1) + "px," + cy.toFixed(1) + "px,0)"; model.draw(pose()); }
    else man.style.transform = "translate3d(" + cx.toFixed(1) + "px," + cy.toFixed(1) + "px,0) rotate(" + s.a.toFixed(3) + "rad) scale(" + (s.dir < 0 && s.state === "walk" ? -1 : 1) + "," + s.st.toFixed(3) + ")";
    hit.style.transform = "translate3d(" + (cx - U * 0.95).toFixed(1) + "px," + (cy - U * 1.52).toFixed(1) + "px,0) rotate(" + s.a.toFixed(3) + "rad)";
    shadow.style.transform = "translate3d(" + (s.x + (1 - high) * Math.sin(s.a) * 0.7 * U - U * 0.75).toFixed(1) + "px,0,0) scale(" + (1 + high * 0.9 + 0.55 * Math.abs(Math.sin(s.a)) * (1 - high)).toFixed(3) + ",1)";
    shadow.style.opacity = (0.95 - high * 0.85).toFixed(3);
    if (s.state === "wave") say.style.transform = "translate3d(" + clamp(s.x, 58, W - 58).toFixed(1) + "px," + (s.y - 2.55 * U).toFixed(1) + "px,0)";
  }

  /* ---------- picking him up (mouse, pen and touch) ---------- */
  function local(e) { return { x: e.clientX, y: e.clientY - base }; }
  hit.addEventListener("pointerdown", function (e) {
    if (e.button > 0 || hand) return;
    e.preventDefault();
    base = box.getBoundingClientRect().top;
    var p = local(e), dx = p.x - s.x, dy = p.y - s.y, c = Math.cos(s.a), n = Math.sin(s.a);
    // where the hand holds him, measured along his own body
    hand = { id: e.pointerId, x: p.x, y: p.y, px: p.x, py: p.y, vx: 0, vy: 0, gx: clamp(dx * c + dy * n, -0.5 * U, 0.5 * U), gy: dx * n - dy * c, x0: p.x, y0: p.y, t0: performance.now(), moved: false };
    hand.px = s.x + hand.gx * c + hand.gy * n; hand.py = s.y + hand.gx * n - hand.gy * c;
    try { hit.setPointerCapture(e.pointerId); } catch (err) {}
    say.classList.remove("is-on");
    kick();
  });
  hit.addEventListener("pointermove", function (e) {
    if (!hand || e.pointerId !== hand.id) return;
    var p = local(e); hand.x = p.x; hand.y = p.y;
    if (!hand.moved && Math.abs(p.x - hand.x0) + Math.abs(p.y - hand.y0) > 5) {
      hand.moved = true; caught = true; s.vx = s.vy = 0; s.state = "held"; s.kind = ""; s.nod = 0; s.wob = 0;
      html.classList.add("sm-drag");
    }
  });
  function release(e) {
    if (!hand || (e && e.pointerId !== undefined && e.pointerId !== hand.id)) return;
    var h = hand, now = performance.now(); hand = null;
    html.classList.remove("sm-drag");
    if (h.moved) {
      s.vx = clamp(s.vx, -2600, 2600); s.vy = clamp(s.vy, -2400, 2000); s.lastv = s.vx;
      wobble(105, 5.4); go(s.y < floor(s.a) - 3 || s.vy < -80 ? "air" : "settle", 0, now);
      if (s.state === "settle") s.sv -= 3;
    } else if (e && e.type === "pointerup") {
      // a plain click: a link under him still works, otherwise he hops
      var under = doc.elementsFromPoint ? doc.elementsFromPoint(e.clientX, e.clientY) : [], link = null;
      for (var i = 0; i < under.length && !link; i++) if (!box.contains(under[i]) && under[i].closest) link = under[i].closest("a,button,input,textarea,label");
      if (link) { link.focus({ preventScroll: true }); link.click(); }
      else if (s.state !== "air" && s.state !== "fall" && s.state !== "down") { caught = true; s.lastv = s.dir * 100; s.vx = s.dir * 60; s.vy = -640; s.w = rnd(-1.5, 1.5); s.sv += 4; go("air", 0, now); }
    }
    kick();
  }
  hit.addEventListener("pointerup", release);
  hit.addEventListener("pointercancel", release);
  hit.addEventListener("lostpointercapture", release);
  hit.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  hit.addEventListener("mouseenter", function () { html.classList.add("sm-over"); });
  hit.addEventListener("mouseleave", function () { html.classList.remove("sm-over"); });
  window.addEventListener("mousemove", function (e) { mouse.x = e.clientX; mouse.y = e.clientY - base; mouse.t = performance.now(); }, { passive: true });

  /* ---------- one loop for everything ---------- */
  var last = performance.now(), raf = 0, scrollY0 = window.scrollY, scrollDy = 0, off = false;
  function frame(now) {
    raf = 0;
    if (off || doc.hidden) return;
    var dt = clamp((now - last) / 1000, 0, 0.05), t = now / 1000, i;
    last = now;
    size();
    ctx.clearRect(0, 0, W, H);

    // falling snow, with a little drift when the page scrolls
    var wind = Math.sin(t * 0.13) * 10 + Math.sin(t * 0.41) * 4, push = scrollDy;
    scrollDy *= 0.85;
    for (i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.y += f.vy * dt - push * (0.15 + f.z * 0.35);
      f.x += (wind * (0.4 + f.z) + Math.sin(t * f.fq + f.ph) * f.amp * 0.6) * dt;
      if (f.y > H + 12) { flakes[i] = flake(false); continue; }
      if (f.y < -60) f.y = H + 10;
      if (f.x < -12) f.x = W + 10; else if (f.x > W + 12) f.x = -10;
      var d = f.r * 2;
      ctx.globalAlpha = f.a;
      ctx.drawImage(sprite, f.x - f.r, f.y - f.r, d, d);
    }

    // the snowy ground he walks on
    var gh = W < 700 ? 7 : 9;
    ctx.globalAlpha = 1;
    var gr = ctx.createLinearGradient(0, H - gh - 6, 0, H);
    gr.addColorStop(0, "rgba(255,255,255,0)");
    gr.addColorStop(0.45, "rgba(255,255,255,.55)");
    gr.addColorStop(1, "rgba(255,255,255,.92)");
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (var x = 0; x <= W + 24; x += 24) ctx.lineTo(x, H - gh + Math.sin(x * 0.035 + 1.3) * 2.2 + Math.sin(x * 0.011) * 1.5);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    // footprints fade away
    for (i = prints.length - 1; i >= 0; i--) {
      var pr = prints[i], age = (now - pr.t) / 1000;
      if (age > 4) { prints.splice(i, 1); continue; }
      ctx.globalAlpha = 0.35 * (1 - age / 4);
      ctx.fillStyle = "#9aa0a8";
      ctx.beginPath();
      ctx.ellipse(pr.x, H - gh * 0.45, U * 0.13, 1.6, 0, 0, 6.283);
      ctx.fill();
    }

    // small steps keep the physics steady on slow screens
    if (alive) {
      for (var n = Math.max(1, Math.ceil(dt / 0.012)), q = 0; q < n; q++) move(now, dt / n);
      place();
    } else if (model) { model.check(); if (model.ready) arrive(); else if (model.failed || model.lost) flat(); }

    // flying snow and gold leaf
    for (i = bits.length - 1; i >= 0; i--) {
      var b = bits[i]; b.age += dt;
      if (b.age > b.life || b.y > H + 20) { bits.splice(i, 1); continue; }
      b.vy += b.g * dt;
      if (b.gold) {
        var drag = Math.exp(-1.9 * dt); b.vx = b.vx * drag + Math.sin(t * 2.3 + b.ph) * 22 * dt; b.vy *= drag; b.rot += b.spin * dt;
        b.x += b.vx * dt; b.y += b.vy * dt - push * 0.9;
        ctx.globalAlpha = Math.min(1, (b.life - b.age) * 1.6);
        ctx.fillStyle = Math.cos(b.rot * 2.1 + b.ph) > 0.82 ? "#fffbe6" : b.gold;             // a flash when a leaf faces the light
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rot * 0.6); ctx.scale(1, 0.25 + 0.75 * Math.abs(Math.cos(b.rot + b.ph)));
        ctx.beginPath(); ctx.moveTo(-b.r, -b.r * 0.6); ctx.lineTo(b.r * 0.7, -b.r); ctx.lineTo(b.r, b.r * 0.5); ctx.lineTo(-b.r * 0.3, b.r); ctx.closePath(); ctx.fill(); ctx.restore();
      } else {
        b.x += b.vx * dt; b.y += b.vy * dt;
        ctx.globalAlpha = 0.95 * (1 - b.age / b.life);
        ctx.drawImage(sprite, b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
      }
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf && !off && !doc.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }

  window.addEventListener("scroll", function () {
    var y = window.scrollY;
    scrollDy += clamp(y - scrollY0, -60, 60) * 0.5;
    scrollY0 = y;
  }, { passive: true });
  window.addEventListener("resize", function () { size(); base = box.getBoundingClientRect().top; kick(); });
  doc.addEventListener("visibilitychange", function () { if (doc.hidden) release(); kick(); });
  // rest while the hidden story covers the page
  new MutationObserver(function () {
    off = !!doc.querySelector(".secret-overlay");
    html.classList.toggle("snow-off", off);
    kick();
  }).observe(body, { childList: true });
  size();
  if (window.DA_DEBUG) window.DA_SNOW = { s: s, pose: function () { return lastPose; }, bits: bits, hand: function () { return hand; }, alive: function () { return alive; }, mishap: function (k) { mishap(k, performance.now()); } };
  kick();
})();
