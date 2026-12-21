/* DigitalAdvero — bow.js
   The gift ribbon on the headline: a satin band runs across the page behind "vaš biznis." (and behind the 3D ring)
   and is tied in a bow at the end of the line. Everything is measured in "em" of the headline, so it fits every screen.
   It appears in one slow movement; afterwards the ends sway gently and now and then a soft light passes over the ribbon.
   Shows with the rest of the winter decoration (1 December – end of February). No motion for "reduce motion". */
(function () {
  "use strict";
  var month = new Date().getMonth();
  if (!(month === 11 || month === 0 || month === 1)) return;
  var doc = document, root = doc.documentElement, h1 = doc.querySelector(".hero-title"), hero = doc.querySelector(".hero-in");
  if (!h1 || !hero) return;
  var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var me = doc.currentScript || doc.querySelector('script[src*="bow.js"]');
  var V = me && /\?v=\d+/.test(me.src) ? me.src.match(/\?v=\d+/)[0] : "";

  function el(cls, html) { var d = doc.createElement("div"); d.className = cls; d.setAttribute("aria-hidden", "true"); if (html) d.innerHTML = html; return d; }
  var ribbon = el("ribbon", '<i style="background-image:url(assets/ribbon.webp' + V + ')"></i>');
  function img(cls, file) { return '<img class="' + cls + '" src="assets/' + file + ".webp" + V + '" alt="" width="840" height="848" decoding="async">'; }
  // the two ends are one picture, shown twice (left half, right half), so each can sway on its own
  var bow = el("bow", img("bow-l", "bow-tails") + img("bow-r", "bow-tails") + '<div class="bow-top">' + img("bow-loops", "bow-loops") + '<i class="bow-light"></i></div>');
  ribbon.innerHTML += '<i class="ribbon-light"></i>';
  [[bow.querySelector(".bow-light"), "bow-loops"], [ribbon.querySelector(".ribbon-light"), "ribbon"]].forEach(function (d) { d[0].style.webkitMaskImage = d[0].style.maskImage = "url(assets/" + d[1] + ".webp" + V + ")"; });
  doc.body.appendChild(ribbon);
  hero.appendChild(bow);
  var left = bow.querySelector(".bow-l"), right = bow.querySelector(".bow-r"), loops = bow.querySelector(".bow-loops"), topPart = bow.querySelector(".bow-top");

  /* ---------- place it: on the middle of the capitals of the last line, right after the full stop ---------- */
  var fs = 48;
  function place() {
    var lines = h1.querySelectorAll(".ln > span"), last = lines.length ? lines[lines.length - 1] : h1;
    var rg = doc.createRange(); rg.selectNodeContents(last);
    var r = rg.getBoundingClientRect(), hr = hero.getBoundingClientRect();
    if (!r.width) return;
    fs = parseFloat(getComputedStyle(h1).fontSize) || 48;
    // the line box stays put while its text is still sliding in, so it gives the final height
    var y = lines.length ? last.parentNode.getBoundingClientRect().top + 0.665 * fs : r.top + 0.605 * fs;
    bow.style.fontSize = ribbon.style.fontSize = fs + "px";
    bow.style.left = (r.right - hr.left + 1.27 * fs).toFixed(1) + "px";
    bow.style.top = (y - hr.top).toFixed(1) + "px";
    ribbon.style.top = (y + window.scrollY).toFixed(1) + "px";
  }
  /* ---------- the ends of the bow sway a little when the mouse brushes past ---------- */
  var a = 0, v = 0, a2 = 0, v2 = 0, raf = 0, last = 0, mx = 0, my = 0, mt = 0;
  function step(now) {
    var dt = Math.min(0.032, (now - last) / 1000 || 0.016); last = now;
    v += (-34 * a - 3.2 * v) * dt; a += v * dt;
    v2 += (-60 * a2 - 7 * v2) * dt; a2 += v2 * dt;
    left.style.transform = right.style.transform = "rotate(" + a.toFixed(3) + "deg)";
    topPart.style.transform = "rotate(" + a2.toFixed(3) + "deg)";
    raf = Math.abs(a) + Math.abs(v) + Math.abs(a2) + Math.abs(v2) > 0.05 ? requestAnimationFrame(step) : 0;
  }
  function push(p) { v = Math.max(-16, Math.min(16, v + p)); v2 = Math.max(-4, Math.min(4, v2 + p * 0.2)); if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } }
  function motion() {
    bow.classList.add("is-live");
    ribbon.classList.add("is-live");
    window.addEventListener("mousemove", function (e) {
      var t = performance.now(), dt = Math.max(8, t - mt), vx = (e.clientX - mx) / dt; mx = e.clientX; my = e.clientY; mt = t;
      if (dt > 120) return;
      var r = bow.getBoundingClientRect();
      if (Math.abs(mx - (r.left + r.width / 2)) > r.width * 0.5 || my < r.top || my > r.bottom) return;
      push(-vx * 2);
    }, { passive: true });
  }

  /* ---------- show it once the pictures are ready and the headline is in ---------- */
  function ready(img) { return img.decode ? img.decode().catch(function () {}) : Promise.resolve(); }
  function show() {
    place();
    root.classList.add("has-bow");
    if (reduce) { ribbon.className += " is-in is-still"; bow.className += " is-in is-still"; return; }
    void bow.offsetWidth;
    ribbon.classList.add("is-in");
    bow.classList.add("is-in");
    setTimeout(motion, 4200);
  }
  var shown = false;
  function start() { if (shown) return; shown = true; Promise.all([ready(left), ready(loops)]).then(function () { setTimeout(show, reduce ? 0 : 420); }); }
  if (window.DA_REVEALED) start(); else doc.addEventListener("da:reveal", start);
  setTimeout(start, 6000);

  new MutationObserver(place).observe(h1, { childList: true });
  if ("ResizeObserver" in window) new ResizeObserver(place).observe(hero); else window.addEventListener("resize", place);
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(place);
  place();
})();
