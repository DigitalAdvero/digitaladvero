/* DigitalAdvero — bow.js
   A small red gift bow tied to the "O" at the end of "Digitalizujemo": the loops lie on the shoulder of the letter and cover
   just a little of it, the ends hang behind it. It is an illustration (flat red tones, gold edge) made of two pictures, the
   loops with the knot and the two ends, so the ends can sway on their own. It opens once, slowly, from the knot, and then only
   moves a little.
   Shows with the rest of the winter decoration (1 December – end of February). Stands still for "reduce motion". */
(function () {
  "use strict";
  var month = new Date().getMonth();
  if (!(month === 11 || month === 0 || month === 1)) return;
  var doc = document, h1 = doc.querySelector(".hero-title"), hero = doc.querySelector(".hero-in");
  if (!h1 || !hero || !("Promise" in window)) return;
  var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var me = doc.currentScript || doc.querySelector('script[src*="bow.js"]');
  var V = me && /\?v=\d+/.test(me.src) ? me.src.match(/\?v=\d+/)[0] : "";

  function img(cls, file) { return '<img class="' + cls + '" src="assets/' + file + ".webp" + V + '" alt="" width="560" height="566" decoding="async">'; }
  function layer(cls, html) { var d = doc.createElement("div"); d.className = "bow " + cls; d.setAttribute("aria-hidden", "true"); d.innerHTML = html; hero.appendChild(d); return d; }
  // two layers in the same place: one behind the letters, one in front; the two ends are one picture, shown twice (left half, right half)
  var back = layer("bow-back", '<div class="bow-ends">' + img("bow-l", "bow-ends") + img("bow-r", "bow-ends") + "</div>"), front = layer("bow-front", img("bow-top", "bow-loops"));
  var both = [back, front], ends = back.firstChild, top = front.firstChild;
  function state(cls) { both.forEach(function (d) { d.classList.add(cls); }); }

  /* ---------- where: on the shoulder of the last letter of the first line ---------- */
  function place() {
    var ln = h1.querySelector(".ln"), sp = ln && ln.firstChild;
    if (!sp) return;
    var rg = doc.createRange(); rg.selectNodeContents(sp);
    var r = rg.getBoundingClientRect(), hr = hero.getBoundingClientRect(), fs = parseFloat(getComputedStyle(h1).fontSize) || 48;
    if (!r.width) return;
    // the line box stays put while its text is still sliding in, so it gives the final height
    var x = (r.right - hr.left + 0.08 * fs).toFixed(1) + "px", y = (ln.getBoundingClientRect().top - hr.top + 0.147 * fs).toFixed(1) + "px";
    both.forEach(function (d) { d.style.fontSize = fs + "px"; d.style.left = x; d.style.top = y; });
  }

  /* ---------- a mouse that brushes past makes it swing softly ---------- */
  var a = 0, v = 0, raf = 0, last = 0, mx = 0, mt = 0;
  function step(now) {
    var dt = Math.min(0.032, (now - last) / 1000 || 0.016); last = now;
    v += (-34 * a - 3.2 * v) * dt; a += v * dt;
    ends.style.transform = "rotate(" + a.toFixed(3) + "deg)";
    top.style.transform = "rotate(" + (a * 0.22).toFixed(3) + "deg)";
    raf = Math.abs(a) + Math.abs(v) > 0.04 ? requestAnimationFrame(step) : 0;
  }
  function motion() {
    state("is-live");
    window.addEventListener("mousemove", function (e) {
      var t = performance.now(), dt = Math.max(8, t - mt), vx = (e.clientX - mx) / dt; mx = e.clientX; mt = t;
      if (dt > 120) return;
      var r = front.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
      v = Math.max(-22, Math.min(22, v - vx * 3));
      if (!raf) { last = t; raf = requestAnimationFrame(step); }
    }, { passive: true });
  }

  /* ---------- show it once the pictures are ready and the headline is in ---------- */
  function ready(i) { return i.decode ? i.decode().catch(function () {}) : Promise.resolve(); }
  var asked = false;
  function ask() {
    if (asked) return;
    asked = true;
    Promise.all([].map.call(hero.querySelectorAll(".bow img"), ready)).then(function () {
      place();
      doc.documentElement.classList.add("has-bow");
      if (reduce) { state("is-still"); return; }
      setTimeout(function () { state("is-in"); setTimeout(motion, 3000); }, 700);
    });
  }
  if (window.DA_REVEALED) ask(); else doc.addEventListener("da:reveal", ask);
  setTimeout(ask, 6000);

  new MutationObserver(place).observe(h1, { childList: true });
  if ("ResizeObserver" in window) new ResizeObserver(place).observe(hero); else window.addEventListener("resize", place);
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(place);
  place();
})();
