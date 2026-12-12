/* DigitalAdvero — snow.js
   Winter: gentle snow over the whole page, a thin snowy ground at the bottom of the screen and a little
   snowman (orange scarf, carrot, black hat) who walks along it, leaves footprints, now and then stops to
   wave and turns around at the edges. He walks on the bottom of the device screen, not of the page.
   Shows only in winter (1 December – end of February), never for "reduce motion", and rests while the
   tab is in the background or the hidden story is open. */
(function () {
  "use strict";
  var month = new Date().getMonth();
  if (!(month === 11 || month === 0 || month === 1)) return;
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var doc = document, html = doc.documentElement, body = doc.body;
  var cv = doc.createElement("canvas");
  var ctx = cv.getContext && cv.getContext("2d");
  if (!ctx) return;
  cv.className = "snow";
  cv.setAttribute("aria-hidden", "true");

  var SVG =
    '<svg class="sm" viewBox="0 0 90 120" aria-hidden="true" focusable="false"><defs>' +
    '<radialGradient id="smSnow" cx="36%" cy="30%" r="75%"><stop offset="0" stop-color="#fff"/><stop offset=".68" stop-color="#f3f2f0"/><stop offset="1" stop-color="#d8d9dc"/></radialGradient></defs>' +
    '<ellipse class="sm-foot sm-foot-b" cx="55" cy="113" rx="8" ry="4.6" fill="#161616"/>' +
    '<ellipse class="sm-foot sm-foot-a" cx="36" cy="113" rx="8" ry="4.6" fill="#1f1f1f"/>' +
    '<g class="sm-body">' +
    '<path class="sm-arm sm-arm-back" d="M33 63 L13 50 M19 54 L14 45 M19 54 L10 55" fill="none" stroke="#4a3426" stroke-width="2.6" stroke-linecap="round"/>' +
    '<circle cx="45" cy="91" r="22" fill="url(#smSnow)"/>' +
    '<circle cx="45" cy="62" r="16" fill="url(#smSnow)"/>' +
    '<circle cx="48" cy="59" r="1.9" fill="#151515"/><circle cx="48.5" cy="67" r="1.9" fill="#151515"/><circle cx="48" cy="84" r="2.1" fill="#151515"/>' +
    '<path class="sm-tail" d="M37 49 L30 68 L37.5 69 L42 51 Z" fill="#e14a12"/>' +
    '<path d="M31 46 Q45 53 59 46 L59.5 51.5 Q45 58.5 30.5 51.5 Z" fill="#ff5a1f"/>' +
    '<path class="sm-arm sm-arm-front" d="M57 63 L77 50 M71 54 L76 45 M71 54 L80 55" fill="none" stroke="#5a3f2e" stroke-width="2.6" stroke-linecap="round"/>' +
    '<g class="sm-head">' +
    '<circle cx="45" cy="33" r="13" fill="url(#smSnow)"/>' +
    '<circle cx="42" cy="30" r="1.7" fill="#151515"/><circle cx="50" cy="30" r="1.7" fill="#151515"/>' +
    '<path d="M52 34 L67 36.5 L52 38.6 Z" fill="#ff5a1f"/>' +
    '<circle cx="40" cy="38.5" r=".95" fill="#151515"/><circle cx="43" cy="40.4" r=".95" fill="#151515"/><circle cx="46.4" cy="40.8" r=".95" fill="#151515"/><circle cx="49.6" cy="39.6" r=".95" fill="#151515"/>' +
    '<g class="sm-hat"><rect x="32" y="19" width="26" height="3.6" rx="1.6" fill="#111"/><rect x="36.5" y="4" width="17" height="16" rx="2.2" fill="#141414"/><rect x="36.5" y="14.5" width="17" height="3.4" fill="#ff5a1f"/></g>' +
    "</g></g></svg>";

  var man = doc.createElement("div");
  man.className = "snowman";
  man.setAttribute("aria-hidden", "true");
  man.innerHTML = '<div class="sm-walk"><i class="sm-shadow"></i><div class="sm-flip">' + SVG + "</div></div>";
  body.appendChild(cv);
  body.appendChild(man);
  var walkEl = man.querySelector(".sm-walk"), flipEl = man.querySelector(".sm-flip");

  /* ---------- snow ---------- */
  var W = 0, H = 0, dpr = 1, flakes = [], prints = [];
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
  function size() {
    var w = window.innerWidth, h = window.innerHeight;
    if (w === W && h === H) return;
    var grow = !W;
    W = w; H = h;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var n = Math.round(Math.max(40, Math.min(150, (w * h) / (1440 * 900) * 115)));
    if (grow || Math.abs(n - flakes.length) > 20) { flakes = []; for (var i = 0; i < n; i++) flakes.push(flake(true)); }
    sm.small = w < 700;
    sm.w = sm.small ? 46 : 60;
    sm.speed = sm.small ? 26 : 38;
    if (sm.x > W) sm.x = W - sm.w - 8;
  }

  /* ---------- the snowman ---------- */
  var sm = { x: -70, dir: 1, w: 60, speed: 38, small: false, state: "walk", until: 0, nextRest: 0, stepT: 0, side: 0 };
  function setState(s, ms, now) {
    sm.state = s; sm.until = now + ms;
    man.classList.toggle("is-rest", s !== "walk");
    man.classList.toggle("is-wave", s === "wave");
  }

  var last = performance.now(), raf = 0, scrollY0 = window.scrollY, scrollDy = 0, off = false;
  function frame(now) {
    raf = 0;
    if (off || doc.hidden) return;
    var dt = Math.min(0.05, (now - last) / 1000), t = now / 1000;
    last = now;
    size();
    ctx.clearRect(0, 0, W, H);

    // falling snow, with a little drift when the page scrolls
    var wind = Math.sin(t * 0.13) * 10 + Math.sin(t * 0.41) * 4, push = scrollDy;
    scrollDy *= 0.85;
    for (var i = 0; i < flakes.length; i++) {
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

    // the snowy ground the snowman walks on
    var gh = sm.small ? 7 : 9;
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
    for (var p = prints.length - 1; p >= 0; p--) {
      var pr = prints[p], age = (now - pr.t) / 1000;
      if (age > 4) { prints.splice(p, 1); continue; }
      ctx.globalAlpha = 0.35 * (1 - age / 4);
      ctx.fillStyle = "#9aa0a8";
      ctx.beginPath();
      ctx.ellipse(pr.x, H - gh * 0.45, sm.small ? 3.6 : 4.6, 1.5, 0, 0, 6.283);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // the snowman: walks, rests and waves now and then, turns around at the edges
    if (sm.state === "walk") {
      sm.x += sm.dir * sm.speed * dt;
      sm.stepT += dt;
      if (sm.stepT > 0.31) {
        sm.stepT = 0; sm.side ^= 1;
        prints.push({ x: sm.x + sm.w * (0.42 + (sm.side ? 0.1 : -0.1)), t: now });
      }
      var lo = 8, hi = W - sm.w - 8;
      if ((sm.dir > 0 && sm.x >= hi) || (sm.dir < 0 && sm.x <= lo)) {
        sm.x = Math.max(lo, Math.min(hi, sm.x));
        setState("turn", 900, now);
      } else if (now > sm.nextRest && sm.x > W * 0.2 && sm.x < W * 0.8) {
        sm.nextRest = now + 16000 + Math.random() * 16000;
        setState("wave", 2600, now);
      }
    } else if (now >= sm.until) {
      if (sm.state === "turn") { sm.dir = -sm.dir; flipEl.style.transform = "scaleX(" + sm.dir + ")"; }
      setState("walk", 0, now);
    }
    walkEl.style.transform = "translate3d(" + sm.x.toFixed(1) + "px,0,0)";
    raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf && !off && !doc.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }

  sm.nextRest = performance.now() + 9000;
  window.addEventListener("scroll", function () {
    var y = window.scrollY;
    scrollDy += Math.max(-60, Math.min(60, y - scrollY0)) * 0.5;
    scrollY0 = y;
  }, { passive: true });
  window.addEventListener("resize", function () { size(); kick(); });
  doc.addEventListener("visibilitychange", kick);
  // rest while the hidden story covers the page
  new MutationObserver(function () {
    off = !!doc.querySelector(".secret-overlay");
    html.classList.toggle("snow-off", off);
    kick();
  }).observe(body, { childList: true });
  size();
  sm.x = Math.min(W * 0.12, 120);
  kick();
})();
