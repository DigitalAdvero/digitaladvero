/* DigitalAdvero — sheet.js
   The first screen is the logo: one white sheet with the DA mark cut through it. Behind the sheet is the page itself
   (the glossy ring on black, js/ring.js), so the cut is a window with real depth: its walls follow the mouse, and
   scrolling flies the camera through the letter D. The shape is read from the path the header uses (#da-mark).
   On a touch screen the page jumps along with the finger, so there the camera glides after it (follow) and the sheet
   stays on the screen until the camera is through. Nothing gets a new size while the camera moves: that makes a phone stutter.
   With "reduce motion", or without a graphics card, nothing flies: the sheet scrolls away like any first screen.
   Without WebGL the flat mark on a white sheet stays (.sheet-flat). */
(function () {
  "use strict";
  var doc = document, root = doc.documentElement;
  var hero = doc.getElementById("top"), stage = doc.querySelector(".sheet");
  if (!hero || !stage) return;
  var face = stage.querySelector(".sheet-face"), flat = stage.querySelector(".sheet-mark");
  var nav = doc.getElementById("nav"), theme = doc.querySelector('meta[name="theme-color"]');
  var media = function (q) { return !!(window.matchMedia && window.matchMedia(q).matches); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var mix = function (a, b, t) { return a + (b - a) * t; };
  var smooth = function (a, b, v) { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  var reduce = media("(prefers-reduced-motion: reduce)");
  var touch = !media("(hover: hover) and (pointer: fine)") || Math.min(screen.width, screen.height) < 600;      // some phones say they have a mouse
  var calm = reduce, drawn = false, soft = false;                    // calm: no flight · drawn: WebGL draws the sheet · soft: no graphics card
  // read by ring.js: go = 0 while the ring stands behind the letter D, 1 = its usual place · x, y, r = the D on the screen (px)
  // hole = the letter D as triangles, with k, ox, oy = its scale and place now · busy = the camera moves · sharp = share of the points to draw
  // read by app.js: covers = the sheet hides the page · touch = the camera glides
  var state = window.DA_SHEET = { go: 0, x: 0, y: 0, r: 200, hole: null, k: 1, ox: 0, oy: 0, busy: false, sharp: 1, covers: false, touch: false };

  /* ---------- the mark as points and strips of triangles ---------- */
  function points(d) {
    var tok = d.match(/[MLHVCZ]|-?[\d.]+/g), out = [], x = 0, y = 0, c = "", i = 0, n = function () { return parseFloat(tok[i++]); };
    while (i < tok.length) {
      if (/[A-Z]/.test(tok[i])) c = tok[i++];
      if (c === "Z") break;
      if (c === "M" || c === "L") { x = n(); y = n(); out.push([x, y]); }
      else if (c === "H") { x = n(); out.push([x, y]); }
      else if (c === "V") { y = n(); out.push([x, y]); }
      else if (c === "C") {
        var a = n(), b = n(), e = n(), f = n(), g = n(), h = n();
        for (var k = 1; k <= 22; k++) {
          var t = k / 22, u = 1 - t;
          out.push([u * u * u * x + 3 * u * u * t * a + 3 * u * t * t * e + t * t * t * g, u * u * u * y + 3 * u * u * t * b + 3 * u * t * t * f + t * t * t * h]);
        }
        x = g; y = h;
      }
    }
    return out;
  }
  var data = [], part = {};                                           // 7 numbers per point: x, y, depth, normal, distance from the edge, letter
  function add(name, build) { var s = data.length / 7; build(); part[name] = [s, data.length / 7 - s]; }
  function v(x, y, z, nx, ny, e, who) { data.push(x, y, z, nx, ny, e, who); }
  function outline(path, who) {
    var q = points(path.getAttribute("d")), n = q.length, area = 0, i;
    for (i = 0; i < n; i++) area += q[i][0] * q[(i + 1) % n][1] - q[(i + 1) % n][0] * q[i][1];
    var sg = area > 0 ? 1 : -1, seg = [], vert = [];
    for (i = 0; i < n; i++) {                                         // normals point into the hole
      var a = q[i], b = q[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.sqrt(dx * dx + dy * dy) || 1;
      seg.push([-dy / l * sg, dx / l * sg]);
    }
    for (i = 0; i < n; i++) {
      var p0 = seg[(i + n - 1) % n], p1 = seg[i], mx = p0[0] + p1[0], my = p0[1] + p1[1], len = mx * mx + my * my, m = 2 / Math.max(0.35, len);
      vert.push({ round: p0[0] * p1[0] + p0[1] * p1[1] > 0.9, m: [mx * m, my * m], s: [mx / Math.sqrt(len || 1), my / Math.sqrt(len || 1)] });
    }
    return { q: q, seg: seg, vert: vert, who: who, sg: sg };
  }
  // the outline as triangles, a little larger than the letter: corners that stick out are cut off one by one
  function triangles(s) {
    var q = s.q.map(function (p, i) { return [p[0] - s.vert[i].m[0] * 1.6, p[1] - s.vert[i].m[1] * 1.6]; }), out = [], found = true;
    var side = function (a, b, c) { return ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) * s.sg; };
    while (q.length > 2 && found) {
      found = false;
      for (var i = 0; i < q.length && !found; i++) {
        var a = q[(i + q.length - 1) % q.length], b = q[i], c = q[(i + 1) % q.length];
        found = side(a, b, c) >= 0 && !q.some(function (p) { return p !== a && p !== b && p !== c && side(a, b, p) >= 0 && side(b, c, p) >= 0 && side(c, a, p) >= 0; });
        if (found) { out.push(a[0], a[1], b[0], b[1], c[0], c[1]); q.splice(i, 1); }
      }
    }
    return out;
  }
  function strips(shapes, z0, z1, w) {                                // w = 0: the walls, front to back; else a band along the edge
    shapes.forEach(function (s) {
      s.q.forEach(function (a, i) {
        var j = (i + 1) % s.q.length, b = s.q[j], va = s.vert[i], vb = s.vert[j], na = va.round ? va.s : s.seg[i], nb = vb.round ? vb.s : s.seg[i];
        var A = [a[0], a[1], z0, na, 0], B = [b[0], b[1], z0, nb, 0], C = [b[0] + vb.m[0] * w, b[1] + vb.m[1] * w, z1, nb, 1], E = [a[0] + va.m[0] * w, a[1] + va.m[1] * w, z1, na, 1];
        [A, B, C, A, C, E].forEach(function (k) { v(k[0], k[1], k[2], k[3][0], k[3][1], k[4], s.who); });
      });
    });
  }

  /* ---------- WebGL ---------- */
  var VS = [
    "attribute vec3 p; attribute vec4 n;",
    "uniform vec3 uCam; uniform vec2 uHalf, uV; uniform float uF, uD;",
    "varying vec3 vN; varying float vZ, vWho;",
    "void main(){",
    "  float w = uCam.z + p.z * uD;",                                 // distance from the camera
    "  vec2 s = (p.xy - uCam.xy) * uF + uV * w;",
    "  gl_Position = vec4(s.x / uHalf.x, -s.y / uHalf.y, 1.004 * w - 0.01, w);",
    "  vN = n.xyz; vZ = p.z; vWho = n.w;",
    "}"].join("\n");
  var FULL = "attribute vec3 p; attribute vec4 n; varying vec3 vN; varying float vZ, vWho; void main(){ vN = n.xyz; vZ = 0.0; vWho = n.w; gl_Position = vec4(p.xy, 0.0, 1.0); }";
  var FS = [
    "#ifdef GL_OES_standard_derivatives",
    "#extension GL_OES_standard_derivatives : enable",
    "#endif",
    "precision highp float;",
    "uniform vec2 uRes; uniform float uKind, uCut, uGlow; varying vec3 vN; varying float vZ, vWho;",
    "const vec3 OR = vec3(1.0, 0.353, 0.122);",
    "float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }",
    // the sheet: soft light from the top left, a hardly visible fold of light, fine paper grain
    "vec3 paper(vec2 uv){",
    "  float d = dot(uv, vec2(0.40, 0.60));",
    "  vec3 c = mix(vec3(0.990), vec3(0.894), smoothstep(-0.05, 1.12, d));",
    "  c += 0.010 * smoothstep(0.30, 0.0, abs(uv.x * 0.62 + uv.y - 0.62));",
    "  return c + (hash(gl_FragCoord.xy) - 0.5) * 0.013;",
    "}",
    "void main(){",
    "  vec2 uv = vec2(gl_FragCoord.x / uRes.x, 1.0 - gl_FragCoord.y / uRes.y);",
    "  vec4 o;",
    "  if (uKind < 0.5) o = vec4(paper(uv), 1.0);",                   // the sheet
    // the walls of the cut: grey paper, then one clean line of orange light on the inner edge. White and orange are never mixed: that gives pink
    "  else if (uKind < 1.5) {",
    "    float z = clamp(vZ, 0.0, 1.0), lit = 0.5 + 0.5 * dot(vN.xy, vec2(-0.35, -0.94)), wall = mix(0.76, 0.985, smoothstep(0.08, 0.88, lit)) * mix(1.0, 0.74, z);",
    "    float from = mix(1.0, 0.74, uGlow), soft = 0.02;",
    "#ifdef GL_OES_standard_derivatives",                            // the line stays one pixel sharp, however close the camera is
    "    soft = clamp(fwidth(vZ), 0.002, 0.08);",
    "#endif",
    "    o = vec4(mix(vec3(wall), OR, smoothstep(from, from + soft, z)) + (hash(gl_FragCoord.xy) - 0.5) * 0.012, 1.0);",
    "  }",
    // the pieces that were cut out sink into the dark; then the light comes on: orange in the A, the ring behind the D
    "  else if (uKind < 2.5) o = vec4(mix(mix(paper(uv), vec3(0.04), smoothstep(0.05, 0.55, uCut)), OR, smoothstep(0.45, 0.95, uCut)), 1.0);",
    "  else if (uKind < 3.5) {",
    "    float t = smoothstep(0.05, 0.55, uCut), a = 1.0 - smoothstep(0.45, 1.0, uCut);",
    "    o = vec4(mix(paper(uv), vec3(0.04), t) * a, a);",
    "  }",
    "  else if (uKind < 4.5) {",                                      // a hair of light (or shade) on the edge of the sheet
    "    float lit = dot(vN.xy, vec2(-0.35, -0.94)), a = (1.0 - vN.z) * (lit > 0.0 ? 0.85 * lit + 0.1 : -0.16 * lit) * smoothstep(0.0, 0.3, uCut);",
    "    o = vec4(vec3(lit > 0.0 ? 1.0 : 0.35) * a, a);",
    "  }",
    "  else {",                                                       // the orange light spills a little onto the dark
    "    float e = 1.0 - vN.z, a = vWho < 0.5 ? e * e * 0.09 * uGlow : 0.0;",
    "    o = vec4(OR * a, a * 0.3);",
    "  }",
    "  gl_FragColor = o;",
    "}"].join("\n");
  var canvas = null, gl = null, solid = null, full = null;
  function shader(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; }
  function program(vs, fs) {
    var p = gl.createProgram(), a = shader(gl.VERTEX_SHADER, vs), b = shader(gl.FRAGMENT_SHADER, fs);
    if (!a || !b) return null;
    gl.attachShader(p, a); gl.attachShader(p, b); gl.bindAttribLocation(p, 0, "p"); gl.bindAttribLocation(p, 1, "n"); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    p.u = {}; ["uCam", "uHalf", "uV", "uF", "uD", "uRes", "uKind", "uCut", "uGlow"].forEach(function (n) { p.u[n] = gl.getUniformLocation(p, n); });
    return p;
  }
  function build() {
    if (media("(forced-colors: active)")) return false;               // high contrast mode: the visitor's own colours
    canvas = doc.createElement("canvas");
    canvas.className = "sheet-gl"; canvas.setAttribute("aria-hidden", "true");
    gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, stencil: true, powerPreference: "high-performance" });
    if (!gl || !gl.getContextAttributes().stencil) return false;
    var info = gl.getExtension("WEBGL_debug_renderer_info");
    soft = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)));
    gl.getExtension("OES_standard_derivatives");
    solid = program(VS, FS); full = program(FULL, FS);
    if (!solid || !full) return false;
    var shapes = Array.prototype.map.call(doc.querySelectorAll("#da-mark path"), outline);
    shapes.forEach(function (s) {
      [0, 1].forEach(function (z) { add("fan" + s.who + z, function () { s.q.forEach(function (p) { v(p[0], p[1], z, 0, 0, 0, s.who); }); }); });
    });
    state.hole = triangles(shapes[0]);
    add("walls", function () { strips(shapes, 0, 1, 0); });
    add("rim", function () { strips(shapes, 0, 0, -0.42); });
    add("glow", function () { strips(shapes, 1, 1, 7); });
    add("screen", function () { v(-1, -1, 0, 0, 0, 0, 0); v(3, -1, 0, 0, 0, 0, 0); v(-1, 3, 0, 0, 0, 0, 0); });
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);
    gl.clearColor(0, 0, 0, 0); gl.clearStencil(0);
    return true;
  }

  /* ---------- where the mark sits ---------- */
  var DEEP = 0.062, AIM = [47, 15.4];                                 // thickness of the sheet · the point in the upper bar of the D the camera flies to
  var W = 0, H = 0, S0 = 1, O = [0, 0], travel = 1, length = 0, half = 39, quality = 1, fitted = 1, stale = true;
  function measure() {
    var w = stage.clientWidth, h = stage.clientHeight, l = hero.offsetHeight;
    if (w === W && h === H && l === length) return;                    // only the address bar of a phone moved
    W = w; H = h; length = l;
    var t = face.style.transform; face.style.transform = "none";
    var r = flat.getBoundingClientRect(), s = stage.getBoundingClientRect(); face.style.transform = t;
    S0 = r.width / 215.5; O = [r.left - s.left - W / 2 - 2 * S0, r.top - s.top - H / 2 - S0];      // px from the middle of the sheet to the origin of the mark
    travel = Math.max(1, length - H * 1.12); half = nav ? nav.offsetHeight / 2 : half;
    hand = H > W ? TALL : WIDE; stand();
    if (drawn && front) size();
    place(0);
    stale = true;
  }
  function size() {
    var k = soft ? 1 : Math.min(clamp(window.devicePixelRatio || 1, 1.5, W < 760 ? 2 : 1.75), Math.sqrt(6e6 / (W * H))) * quality;
    var w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; stale = true; }
    fitted = quality;
  }
  // tells the ring where the D is while the logo stands still
  function place(scrolled) {
    var x = W / 2 + O[0], y = H / 2 + O[1] - scrolled, k = 1 / (1 + DEEP);
    state.x = x + 66 * S0; state.y = y + 64 * S0; state.r = 50 * S0;
    state.k = S0 * k; state.ox = W / 2 + O[0] * k; state.oy = H / 2 + O[1] * k - scrolled;
  }

  /* ---------- the flight: p = 0 the logo … 1 through the D · cut = 0 a blank sheet … 1 the letters are cut ---------- */
  var mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  // the handover from the headline to the sentence behind the sheet. On an upright screen the headline runs out of the frame sooner
  var WIDE = { fade: 0.28, gone: 0.5, say: 0.44, rise: 0.6 }, TALL = { fade: 0.16, gone: 0.42, say: 0.46, rise: 1 }, hand = WIDE;
  function camera(p) {
    var cover = Math.max(H / 28, W / 74) * 1.05, back0 = 1 + DEEP, back1 = S0 / cover;
    var z = back0 * Math.pow(back1 / back0, p) - DEEP, z1 = back1 - DEEP;                          // even zoom: the distance shrinks by the same share
    var tilt = 0.16 * (1 - p) * (1 - smooth(0.1, hand.say, p));                                    // the mouse lets go before the handover, so that always looks the same
    var k = Math.pow(clamp((z - z1) / (1 - z1), 0, 1), 2.1), V = [mouse.sx * W * tilt, mouse.sy * H * tilt];
    return { z: z, x: mix(AIM[0], (V[0] - O[0]) / S0, k), y: mix(AIM[1], (V[1] - O[1]) / S0, k), V: V };
  }
  function draw(p, cut) {
    var c = camera(p), deep = DEEP * (1 - Math.pow(1 - cut, 3)), open = c.z > 0.012;
    var k = S0 / (c.z + deep);
    state.k = k; state.ox = W / 2 + c.V[0] - c.x * k; state.oy = H / 2 + c.V[1] - c.y * k;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.disable(gl.BLEND); gl.depthMask(true); gl.stencilMask(255); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.enable(gl.STENCIL_TEST);
    [full, solid].forEach(function (g) { gl.useProgram(g); gl.uniform2f(g.u.uRes, canvas.width, canvas.height); gl.uniform1f(g.u.uCut, cut); gl.uniform1f(g.u.uGlow, smooth(0.45, 0.95, cut)); });
    gl.uniform3f(solid.u.uCam, c.x, c.y, c.z); gl.uniform2f(solid.u.uHalf, W / 2, H / 2); gl.uniform2f(solid.u.uV, c.V[0], c.V[1]); gl.uniform1f(solid.u.uF, S0); gl.uniform1f(solid.u.uD, deep);
    // stencil bits: 1 = inside a letter at the front, 2 = the A at the back, 4 = the D at the back
    function fan(name, bit) { gl.useProgram(solid); gl.colorMask(false, false, false, false); gl.disable(gl.DEPTH_TEST); gl.stencilMask(bit); gl.stencilFunc(gl.ALWAYS, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INVERT); gl.drawArrays(gl.TRIANGLE_FAN, part[name][0], part[name][1]); gl.colorMask(true, true, true, true); gl.stencilMask(0); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP); }
    function cover(kind, want, bits) { gl.useProgram(full); gl.uniform1f(full.u.uKind, kind); gl.disable(gl.DEPTH_TEST); gl.stencilFunc(gl.EQUAL, want, bits); gl.drawArrays(gl.TRIANGLES, part.screen[0], 3); }
    function mesh(kind, name) { gl.useProgram(solid); gl.uniform1f(solid.u.uKind, kind); gl.drawArrays(gl.TRIANGLES, part[name][0], part[name][1]); }
    if (open) { fan("fan00", 1); fan("fan10", 1); }
    fan("fan11", 2); fan("fan01", 4);
    cover(2, open ? 3 : 2, open ? 3 : 2);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (cut < 1) cover(3, open ? 5 : 4, open ? 5 : 4);
    gl.stencilFunc(gl.EQUAL, open ? 5 : 4, open ? 5 : 4); mesh(5, "glow");
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.stencilFunc(open ? gl.EQUAL : gl.ALWAYS, 1, 1); mesh(1, "walls");
    if (open) {
      cover(0, 0, 1);
      gl.enable(gl.BLEND); gl.stencilFunc(gl.EQUAL, 0, 1); mesh(4, "rim");
    }
    stale = false;
    // whatever is printed on the sheet moves with it, until it has faded: by then the headline is leaving and the sentence behind the sheet takes over
    var see = p < hand.gone;
    if (see) {
      var s = 1 / c.z, tx = W / 2 + c.V[0] - s * (W / 2 + O[0]) - c.x * S0 * s, ty = H / 2 + c.V[1] - s * (H / 2 + O[1]) - c.y * S0 * s;
      face.style.transform = p > 0.0005 ? "matrix(" + s + ",0,0," + s + "," + tx + "," + ty + ")" : "none";
      face.style.opacity = (1 - smooth(hand.fade, hand.gone, p)).toFixed(3);
    }
    if (see !== printed) { printed = see; face.style.visibility = see ? "visible" : "hidden"; }
    return open ? H / 2 + c.V[1] + (1 - c.y) * S0 / c.z : -1;         // where the upper edge of the opening is now
  }

  /* ---------- the sentence behind the sheet: it stands still while the lower edge of the opening uncovers it line by line,
     then it slowly picks up the speed of the page, so it never starts or stops with a jerk ---------- */
  var say = doc.querySelector(".hero-say"), sayX = 0, sayTop = 0, sayAt = null, said = null;
  // its first line stands where the lower edge is at the moment of the handover. In a low, wide window the left wall of the opening
  // is still on the screen then: there the sentence stands beside the wall, otherwise in line with the logo
  function stand() {
    var c = camera(hand.say), w = camera(hand.say + 0.08);
    sayTop = H / 2 + (30.5 - c.y) * S0 / (c.z + DEEP);
    sayX = Math.round(Math.max(0, (2 - w.x) * S0 / (w.z + DEEP) + 20 - O[0] - 2 * S0));
    sayAt = null;
  }
  function speak(p) {
    if (!say) return;
    var end = length - H, from = hand.rise * travel, x = p * travel + clamp(window.scrollY - travel, 0, end - travel), t = clamp((x - from) / (end - from), 0, 1);
    var y = Math.round((sayTop - (end - from) * t * t * t * (1 - t / 2)) * 2) / 2, on = p >= 1 || state.oy + 30.5 * state.k > y;
    if (y !== sayAt) { sayAt = y; say.style.transform = "translate3d(" + sayX + "px," + y + "px,0)"; }
    if (on !== said) { said = on; say.style.visibility = on ? "visible" : "hidden"; }          // never seen through the lower half of the D
  }

  /* ---------- what the rest of the page knows: is the sheet in front, and does the header lie on it ---------- */
  var front = null, above = null, printed = null;
  function setFront(on) {
    if (on === front) return;
    front = on;
    state.covers = on && !calm;
    root.classList.toggle("sheet-on", on);
    if (theme) theme.setAttribute("content", on ? "#f7f7f7" : "#0a0a0a");
    if (drawn && on) size();
    if (!calm && !on) { printed = false; face.style.visibility = "hidden"; }
    try { doc.dispatchEvent(new CustomEvent("da:sheet")); } catch (e) {}
  }
  // further down the page the canvas gives its memory back; it returns before the sheet does. Any other new size waits until the page stands still
  var rest = 0;
  function park() {
    var near = window.scrollY < length + H * 1.5;
    if (near !== canvas.width > 1) { if (near) size(); else canvas.width = canvas.height = 1; }
    clearTimeout(rest);
    rest = setTimeout(function () { if (drawn && state.go === 1 && canvas.width > 1) size(); }, 300);
  }
  function setNav(on) { if (on !== above) { above = on; root.classList.toggle("sheet-nav", on); } }

  /* ---------- the other white surfaces are pieces of the same sheet: their cut edge shows on the side that faces the middle of the screen ---------- */
  var pieces = Array.prototype.slice.call(doc.querySelectorAll(".card, .panel"));
  function sides() {
    if (reduce) return;
    var h = window.innerHeight, m = window.innerWidth < 700 ? 5 : 7;
    pieces.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.bottom < -40 || r.top > h + 40) return;
      var off = r.bottom < h / 2 ? r.bottom - h / 2 : r.top > h / 2 ? r.top - h / 2 : 0, ey = Math.round(-clamp(off / (h * 0.42), -1, 1) * m * 2) / 2;
      if (el.__ey !== ey) { el.__ey = ey; el.style.setProperty("--ey", ey + "px"); }
    });
  }

  /* ---------- touch: the camera glides after the finger, and even after a quick flick it shows the whole passage ---------- */
  var at = -1, speed = 0;
  function follow(aim, dt) {
    if (at < 0) at = Math.min(aim, 1);
    for (var n = Math.ceil(dt / 0.008), h = dt / n, i = 0; i < n; i++) {
      speed += (clamp((aim - at) / 0.13, -1.55, 1.55) - speed) * (1 - Math.exp(-h / 0.035));
      at += speed * h;
    }
    if (at >= 1 || at <= 0 || (Math.abs(aim - at) < 0.0004 && Math.abs(speed) < 0.004)) { at = clamp(Math.abs(aim - at) < 0.0004 ? aim : at, 0, 1); speed = 0; }
    return at;
  }

  /* ---------- keeping up: when the pictures of the flight come late, the ring is drawn with fewer points at once and the sheet as soon as it stands still ---------- */
  var LESS = [1, 0.8, 0.64, 0.5], SHEET = [1, 1, 0.8, 0.7], less = 0, first = 0, late = [];
  function watch(dt) {
    if (less < 0 || dt > 250) return;
    var n = late.push(dt);
    if (n < 5) return;
    var avg = late.slice().sort(function (a, b) { return a - b; }).slice(0, n - 2).reduce(function (a, b) { return a + b; }) / (n - 2);      // two hiccups do not count
    if (n < 9 && avg < 28) return;                                    // far too slow shows after five pictures, a little too slow after nine
    late = [];
    if (avg < 21) return;
    if (less < 3) { first = first || avg; less = Math.min(3, less + (avg < 28 ? 1 : 2)); quality = SHEET[less]; }
    else if (fitted === quality && avg > first * 0.9) { less = -1; quality = 1; }          // nothing helped: the limit is somewhere else (battery saver)
  }

  /* ---------- run ---------- */
  var raf = 0, t0 = 0, last = 0, before = -1, moving = false, CUT = 1250;
  function kick() { if (!raf) { raf = requestAnimationFrame(frame); state.busy = state.covers; } }
  function frame(now) {
    raf = 0; state.busy = false;
    if (calm) {
      var r = hero.getBoundingClientRect();
      setFront(r.bottom > 0); setNav(r.bottom > half);
      state.go = drawn && front ? 0 : 1;
      if (drawn && front && stale) draw(0, 1);
      place(-r.top);
    } else {
      if (!t0) t0 = now;
      var dt = now - last, cut = clamp((now - t0) / CUT, 0, 1), aim = clamp(window.scrollY / travel, 0, 1.06);
      var p = touch ? follow(aim, clamp(moving ? dt : 16, 1, 50) / 1000) : Math.min(aim, 1), moves = before >= 0 && p !== before;
      last = now; before = state.go = p;
      mouse.sx += (mouse.x - mouse.sx) * 0.07; mouse.sy += (mouse.y - mouse.sy) * 0.07;
      setFront(p < 1);
      if (p < 1) {
        if (moves) { if (moving) watch(dt); } else { late = []; size(); }
        state.sharp = moves && less > 0 ? LESS[less] : 1;
        setNav(draw(p, cut) > half);
        speak(p);
        if (window.DA_RING) window.DA_RING(now, moves);
        if (moves || cut < 1 || Math.abs(mouse.x - mouse.sx) + Math.abs(mouse.y - mouse.sy) > 0.002) kick();      // one more picture after the last move: at rest everything is sharp
      } else { setNav(false); speak(1); park(); }
      moving = moves;
    }
    if (!state.covers) sides();
  }
  function flatOnly() {
    var lost = drawn;
    drawn = false; calm = true; state.covers = false; state.go = 1;
    if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
    face.style.cssText = ""; if (say) say.style.cssText = "";
    root.classList.remove("sheet-ready", "sheet-touch");
    root.classList.add("sheet-flat");
    if (!lost || window.scrollY < 4) root.classList.add("sheet-calm");      // a shorter first screen, but never while someone reads further down
    measure(); kick();
  }

  try { drawn = build(); } catch (e) { drawn = false; }
  if (drawn) {
    calm = reduce || soft;
    stage.insertBefore(canvas, face);
    root.classList.toggle("sheet-calm", calm);
    state.touch = touch && !calm;
    root.classList.toggle("sheet-touch", state.touch);
    root.classList.remove("sheet-flat");
    root.classList.add("sheet-ready");
    canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); if (drawn) flatOnly(); });
    if (!calm && !touch) window.addEventListener("mousemove", function (e) {
      mouse.x = e.clientX / window.innerWidth * 2 - 1; mouse.y = e.clientY / window.innerHeight * 2 - 1;
      if (front) kick();
    }, { passive: true });
    measure(); kick();
  } else flatOnly();
  window.addEventListener("scroll", kick, { passive: true });
  // the browser inside some apps makes the page a little higher in every picture while its bar goes away: the new size waits until the bar stands still
  var settle = 0, resized = function () { measure(); kick(); };
  window.addEventListener("resize", function () { clearTimeout(settle); if (touch && stage.clientWidth === W) settle = setTimeout(resized, 250); else resized(); });
})();
