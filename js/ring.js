/* DigitalAdvero — ring.js
   The glossy black ring with orange and white light behind the hero and the contact section.
   One fixed WebGL canvas that ray-marches a slowly breathing torus. While the white sheet is in front (js/sheet.js)
   the ring stands behind the letter D; as the camera flies through, it takes its usual place. It only renders while
   the hero or the contact section is on screen, turns with the scroll and the mouse, lowers its resolution on slow
   devices and shows a still frame for "reduce motion". Without WebGL the contact section uses a CSS ring (.no-gl .ring-css).
   The canvas keeps its size while a phone hides its address bar: a new canvas in every frame makes the page stutter. */
(function () {
  "use strict";
  var hero = document.getElementById("top");
  if (!hero) return;
  var cta = document.getElementById("kontakt");
  var root = document.documentElement;
  var reduce = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  var canvas = document.createElement("canvas");
  canvas.className = "ring-gl";
  canvas.setAttribute("aria-hidden", "true");
  var gl = null;
  try {
    gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
  } catch (e) { gl = null; }
  if (!gl) { root.classList.add("no-gl"); return; }

  var VS = "attribute vec2 p; uniform vec4 uMap; void main(){ gl_Position = vec4(p * uMap.xy + uMap.zw, 0.0, 1.0); }";
  var FS = [
    "precision highp float;",
    "uniform vec2 uRes, uA, uB, uC; uniform mat3 uM; uniform vec3 uPos; uniform float uTube;",
    "const vec3 OR = vec3(1.0, 0.353, 0.122);",
    // the ring: a torus whose tube gently swells and whose rim waves, so the light keeps sliding over it. The waves are
    // sin(3a + ..), sin(5a - ..) and sin(2a - ..) of the angle a around the ring; they are built from cos a and sin a, because
    // atan and sin in every step are slow on a phone. uA, uB, uC = where each wave is now (cos, sin)
    "vec2 mul(vec2 a, vec2 b){ return vec2(a.x * b.x - a.y * b.y, a.y * b.x + a.x * b.y); }",
    "vec2 c1, c2, c3, c5; float l;",
    "vec2 tube(vec3 q){",
    "  l = length(q.xz); c1 = q.xz / l; c2 = mul(c1, c1); c3 = mul(c2, c1); c5 = mul(c3, c2);",
    "  return vec2(l - 1.0, q.y + 0.075 * (c3.y * uA.x + c3.x * uA.y) + 0.03 * (c5.y * uB.x - c5.x * uB.y));",
    "}",
    "float map(vec3 q){ vec2 m = tube(q); return length(m) - uTube - 0.035 * (c2.y * uC.x - c2.x * uC.y); }",
    "vec3 nrm(vec3 q){",
    "  vec2 m = normalize(tube(q));",
    "  float a = (m.y * (0.225 * (c3.x * uA.x - c3.y * uA.y) + 0.15 * (c5.x * uB.x + c5.y * uB.y)) - 0.07 * (c2.x * uC.x + c2.y * uC.y)) / l;",
    "  return normalize(vec3(m.x * c1.x - a * c1.y, m.y, m.x * c1.y + a * c1.x));",
    "}",
    // a dark studio: white soft boxes above and at the side, an orange light behind and a warm horizon
    "vec3 env(vec3 d){",
    "  vec3 c = vec3(0.0);",
    "  c += smoothstep(0.42, 0.92, d.y) * (0.5 + 0.5 * smoothstep(0.95, 0.0, abs(d.x))) * 1.6;",
    "  c += smoothstep(0.1, 0.0, abs(d.x - 0.78)) * smoothstep(-0.55, 0.45, d.y) * 1.7;",
    "  c += smoothstep(0.05, 0.0, abs(d.x + 0.5)) * smoothstep(0.05, 0.6, d.y) * 0.8;",
    "  float o = max(dot(d, normalize(vec3(-0.7, -0.45, -0.55))), 0.0);",
    "  c += OR * (o * o * 2.2 + pow(o, 14.0) * 2.5);",
    "  c += OR * exp(-abs(d.y + 0.08) * 7.0) * 0.45;",
    "  return c;",
    "}",
    "void main(){",
    "  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y - uPos.xy;",
    "  vec3 rd = normalize(vec3(uv, -1.45));",
    "  float b = uPos.z * rd.z, h = b * b - (uPos.z * uPos.z - 2.89);",
    "  vec3 col = vec3(0.0); float a = 0.0;",
    "  if (h > 0.0) {",
    "    h = sqrt(h);",
    "    vec3 o = vec3(0.0, 0.0, uPos.z) * uM, w = rd * uM;",          // the ray, seen from the ring
    "    float t = max(-b - h, 0.0), tm = -b + h, dm = 1e3, tdm = t;",
    "    bool hit = false;",
    "    for (int i = 0; i < 96; i++) {",
    "      float d = map(o + w * t);",
    "      if (d < dm) { dm = d; tdm = t; }",
    "      if (d < 0.0005 * t) { hit = true; break; }",
    "      t += d * 0.85;",
    "      if (t > tm) break;",
    "    }",
    "    if (hit) {",
    "      vec3 n = uM * nrm(o + w * t);",
    "      float ndv = clamp(dot(n, -rd), 0.0, 1.0);",
    "      vec3 r = reflect(rd, n);",
    "      float F = 0.04 + 0.96 * pow(1.0 - ndv, 5.0);",
    "      float film = pow(1.0 - ndv, 2.2);",
    // the white reflections end where the orange rim begins: mixed, they would turn pink
    "      col = vec3(0.01) + env(r) * (0.1 + 0.9 * F) * (1.0 - smoothstep(0.35, 0.8, film));",
    "      col += OR * smoothstep(0.36, 0.95, film) * 0.8;",
    "      col += pow(max(dot(r, normalize(vec3(0.35, 0.85, 0.5))), 0.0), 90.0) * 1.6;",
    "      a = 1.0;",
    "    } else {",
    "      float px = 1.8 * tdm / (1.45 * uRes.y);",
    "      float cov = 1.0 - smoothstep(0.0, px, dm);",
    "      col = vec3(1.0, 0.41, 0.13) * cov * 0.95;",
    "      a = cov;",
    "    }",
    "    float g = exp(-max(dm, 0.0) * 8.0) * (1.0 - a) * 0.22;",
    "    col += OR * g;",
    "    a = min(a + g, 1.0);",
    "  }",
    "  col = col / (1.0 + 0.22 * col);",
    "  gl_FragColor = vec4(min(col, vec3(a)), a);",
    "}"
  ].join("\n");

  function shader(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  }
  function program(vert, frag) {
    var p = gl.createProgram(), v = shader(gl.VERTEX_SHADER, vert), f = shader(gl.FRAGMENT_SHADER, frag);
    if (!v || !f) return null;
    gl.attachShader(p, v); gl.attachShader(p, f); gl.bindAttribLocation(p, 0, "p"); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    p.u = {}; ["uRes", "uA", "uB", "uC", "uM", "uPos", "uTube", "uMap", "uPart"].forEach(function (n) { p.u[n] = gl.getUniformLocation(p, n); });
    return p;
  }
  var prog = program(VS, FS);
  if (!prog) { root.classList.add("no-gl"); return; }
  // points: three for the whole screen, then the letter D as triangles (from js/sheet.js)
  var L = window.DA_SHEET || { go: 1 }, hole = L.hole || [];
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3].concat(hole)), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.clearColor(0, 0, 0, 0);
  document.body.insertBefore(canvas, document.body.firstChild);

  /* ---------- size & quality ---------- */
  // a GPU-less (software) renderer gets a smaller, slower ring so the page stays responsive
  var soft = false;
  try {
    var info = gl.getExtension("WEBGL_debug_renderer_info");
    soft = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)));
  } catch (e) { soft = false; }
  var quality = 1, minQuality = soft ? 0.8 : 0.55, idleMs = soft ? 45 : 30;
  var W = 0, H = 0;                                                   // css size of the canvas; only a really different screen gives a new canvas
  function size() {
    var w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    if (w === W && h === H) return;
    W = w; H = h;
    var mobile = w < 760, s = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.25) * (mobile ? 0.62 : 0.72) * (soft ? 0.5 : 1);
    canvas.width = Math.max(2, Math.round(w * s)); canvas.height = Math.max(2, Math.round(h * s));
    if (small) { gl.deleteFramebuffer(small.f); gl.deleteTexture(small.t); small = null; }
  }
  // fewer points without a new canvas: the ring is drawn into a corner of a picture in memory and stretched from there
  var small = null, copy = null;
  function memory() {
    copy = copy || program("attribute vec2 p; varying vec2 v; void main(){ v = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }",
      "precision highp float; varying vec2 v; uniform sampler2D t; uniform vec4 uPart; void main(){ gl_FragColor = texture2D(t, min(v * uPart.xy, uPart.zw)); }");
    var t = gl.createTexture(), f = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, canvas.width, canvas.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k[0], k[1]); });
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    small = { f: f, t: t, ok: !!copy && gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE };
  }

  /* ---------- where the ring sits: hero pose, then a second pose in the contact section ---------- */
  var mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function pose(time) {
    var asp = W / H, wide = asp >= 1, away = L.go < 1, P;                    // away: the sheet is in front, nothing else needs measuring
    var hp = away ? 0 : clamp((window.scrollY - hero.offsetHeight + H) / H, 0, 1);      // 0 = the last screen of the hero, 1 = it has scrolled away
    var r = cta && hp >= 1 ? cta.getBoundingClientRect() : null;
    if (r && r.top < H) {
      var cp = clamp(1 - r.top / H, 0, 1.6);
      P = wide ? { rx: 0.62 + cp * 0.25, rz: 0.55 - cp * 0.15, x: -0.12, y: -0.62 + cp * 0.12, z: 2.2 }
               : { rx: 0.7 + cp * 0.2, rz: 0.5 - cp * 0.1, x: 0.0, y: -0.5 + cp * 0.1, z: 2.8 };
    } else {
      P = wide ? { rx: 1.02 + hp * 0.5, rz: -0.3 + hp * 0.2, x: 0.44 + (asp - 1.6) * (asp > 1.6 ? 0.5 : 0.05), y: -0.6 + hp * 0.3, z: 2.15 - hp * 0.25 }
               : { rx: 1.1 + hp * 0.4, rz: -0.35 + hp * 0.2, x: 0.05, y: -0.32 + hp * 0.25, z: 2.9 - hp * 0.3 };
    }
    if (away) {
      var e = L.go * L.go * (3 - 2 * L.go), mix = function (a, b) { return a + (b - a) * e; };
      var R = L.r / H, z = 1.45 / (R * 1.24);
      P = { rx: mix(0.98, P.rx), rz: mix(-0.38, P.rz), x: mix((L.x - W / 2) / H + 0.08 * R, P.x), y: mix((H / 2 - L.y) / H - 0.13 * R, P.y), z: z * Math.pow(P.z / z, e), tube: mix(0.39, 0.2) };
    }
    P.ry = time * 0.12;
    P.rx += mouse.sy * 0.06;
    P.rz += mouse.sx * 0.05;
    return P;
  }
  // rotation R = Rz * Rx * Ry, uploaded column-major; the shader uses p * uM = R^T p (world -> ring space)
  function matrix(rx, ry, rz) {
    var cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
    var a00 = cy, a01 = 0, a02 = sy, a10 = sx * sy, a11 = cx, a12 = -sx * cy, a20 = -cx * sy, a21 = sx, a22 = cx * cy;
    var r00 = cz * a00 - sz * a10, r01 = cz * a01 - sz * a11, r02 = cz * a02 - sz * a12;
    var r10 = sz * a00 + cz * a10, r11 = sz * a01 + cz * a11, r12 = sz * a02 + cz * a12;
    return new Float32Array([r00, r10, a20, r01, r11, a21, r02, r12, a22]);
  }
  function draw(time) {
    var P = pose(time), q = quality * (L.go < 1 && L.sharp || 1), u = prog.u, less = q < 0.97 || (L.touch && !small);      // a phone tries it once at the start: in the flight it must not cost a picture
    if (less && !small) memory();
    less = less && small.ok;
    var w = less ? Math.round(canvas.width * q) : canvas.width, h = less ? Math.round(canvas.height * q) : canvas.height;
    var wave = function (to, a) { gl.uniform2f(to, Math.cos(a), Math.sin(a)); };
    gl.bindFramebuffer(gl.FRAMEBUFFER, less ? small.f : null);
    gl.viewport(0, 0, w, h);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(prog);
    gl.uniform2f(u.uRes, w, h);
    wave(u.uA, time * 0.55); wave(u.uB, time * 0.9); wave(u.uC, time * 0.4);
    gl.uniformMatrix3fv(u.uM, false, matrix(P.rx, P.ry, P.rz));
    gl.uniform3f(u.uPos, P.x, P.y, P.z);
    gl.uniform1f(u.uTube, P.tube || 0.2);
    // while the sheet is in front, only the part that shows through the letter D is worked out
    if (L.go < 1 && hole.length) { gl.uniform4f(u.uMap, 2 * L.k / W, -2 * L.k / H, 2 * L.ox / W - 1, 1 - 2 * L.oy / H); gl.drawArrays(gl.TRIANGLES, 3, hole.length / 2); }
    else { gl.uniform4f(u.uMap, 1, 1, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    if (less) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(copy);
      gl.uniform4f(copy.u.uPart, w / canvas.width, h / canvas.height, (w - 0.5) / canvas.width, (h - 0.5) / canvas.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }

  /* ---------- loop: only while the hero or the contact section is visible ---------- */
  var visHero = true, visCta = false;
  var raf = 0, t0 = performance.now(), lastFrame = 0, lastScroll = 0, slow = 0, frames = 0, lost = false, covered = false;
  function active() { return !lost && !covered && (visHero || visCta) && !document.hidden; }
  function paint(now) {
    canvas.classList.add("is-on");
    lastFrame = now;
    mouse.sx += (mouse.x - mouse.sx) * 0.06;
    mouse.sy += (mouse.y - mouse.sy) * 0.06;
    draw(reduce ? 2.0 : (now - t0) / 1000);
  }
  function frame(now) {
    raf = 0;
    if (!active()) { canvas.classList.remove("is-on"); return; }
    var dt = lastFrame ? now - lastFrame : 1000;
    // ~30 fps while nothing else moves, full rate while scrolling. While the camera moves, the sheet asks for the ring in its own frames
    if (!reduce && (L.busy || !dt || (dt < idleMs && (soft || now - lastScroll > 400)))) { raf = requestAnimationFrame(frame); return; }
    // a device that cannot keep up gets a lower resolution
    if (frames++ > 8 && quality > minQuality) {
      slow = dt > 48 + (soft ? 30 : 0) ? slow + 1 : Math.max(0, slow - 1);
      if (slow > 12) { quality = Math.max(minQuality, quality - 0.15); slow = 0; }
    }
    paint(now);
    if (!reduce) raf = requestAnimationFrame(frame);
  }
  // called by js/sheet.js, so that the opening and the ring behind it always show the same moment
  window.DA_RING = function (now, moves) { if (active() && (moves || now - lastFrame >= idleMs)) paint(now); };
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }

  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.target === hero) visHero = e.isIntersecting; else visCta = e.isIntersecting; });
      kick();
    });
    io.observe(hero);
    if (cta) io.observe(cta);
  }
  // rest while the hidden logo scene (secret.js) covers the page
  new MutationObserver(function () { covered = !!document.querySelector(".secret-overlay"); lastFrame = 0; kick(); }).observe(document.body, { childList: true });
  document.addEventListener("visibilitychange", function () { lastFrame = 0; kick(); });
  window.addEventListener("scroll", function () { lastScroll = performance.now(); kick(); }, { passive: true });
  // only the height changes on a phone: the bar of the browser moves. A new canvas waits until it stands still
  var settle = 0, touch = !(window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches);
  function resized() { size(); lastFrame = 0; kick(); }               // a new canvas is empty: it is drawn in the very next picture
  window.addEventListener("resize", function () { clearTimeout(settle); if (touch && canvas.clientWidth === W) settle = setTimeout(resized, 250); else resized(); });
  window.addEventListener("mousemove", function (e) {
    mouse.x = e.clientX / window.innerWidth * 2 - 1;
    mouse.y = e.clientY / window.innerHeight * 2 - 1;
  }, { passive: true });
  canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); lost = true; canvas.classList.remove("is-on"); root.classList.add("no-gl"); });
  size();
  kick();
})();
