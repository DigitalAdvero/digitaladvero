/* DigitalAdvero — snowman.js
   The 3D snowman: a small WebGL model (snowballs, coal, carrot, twig arms, knitted scarf, felt hat, boots) lit in real time.
   window.DA_Snowman(canvas) returns null when WebGL is not available, otherwise { ready, failed, check(), draw(pose) }:
   call check() until it is ready (the shader compiles in the background), then draw(pose).
   Model space: the origin is the centre of the lowest snowball, y is up, the face looks towards +z, the ground is at y = GROUND.
   The canvas shows the space around (0, MIDDLE), so he can turn any way up without being cut off.
   How he moves (walking, being dragged, falling) is decided in snow.js; this file only draws the pose it is given. */
(function () {
  "use strict";
  var GROUND = -0.66, MIDDLE = 0.72, HALF = 2.35;       // MIDDLE: the point in the centre of the canvas, HALF: half of the canvas

  /* ---------- small matrix kit (column-major) ---------- */
  function mul(a, b) {
    var r = new Float32Array(16);
    for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) r[i * 4 + j] = a[j] * b[i * 4] + a[4 + j] * b[i * 4 + 1] + a[8 + j] * b[i * 4 + 2] + a[12 + j] * b[i * 4 + 3];
    return r;
  }
  function T(x, y, z) { return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]); }
  function S(x, y, z) { return new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]); }
  function RX(a) { var c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); }
  function RY(a) { var c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); }
  function RZ(a) { var c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }
  function chain() { var m = arguments[0]; for (var i = 1; i < arguments.length; i++) m = mul(m, arguments[i]); return m; }
  function at(m, x, y, z) { return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]; }
  // inverse transpose of the upper 3x3: keeps normals right when he is squashed
  function normalMatrix(m) {
    var a = m[0], b = m[1], c = m[2], d = m[4], e = m[5], f = m[6], g = m[8], h = m[9], i = m[10];
    var A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, k = 1 / (a * A + b * B + c * C || 1);
    return new Float32Array([A * k, B * k, C * k, (c * h - b * i) * k, (a * i - c * g) * k, (b * g - a * h) * k, (b * f - c * e) * k, (c * d - a * f) * k, (a * e - b * d) * k]);
  }

  /* ---------- the meshes ---------- */
  function hash(x, y, z) { var s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
  function noise(x, y, z) {
    var X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = x - X, v = y - Y, w = z - Z;
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
    function l(a, b, t) { return a + (b - a) * t; }
    return l(l(l(hash(X, Y, Z), hash(X + 1, Y, Z), u), l(hash(X, Y + 1, Z), hash(X + 1, Y + 1, Z), u), v),
             l(l(hash(X, Y, Z + 1), hash(X + 1, Y, Z + 1), u), l(hash(X, Y + 1, Z + 1), hash(X + 1, Y + 1, Z + 1), u), v), w) * 2 - 1;
  }
  function build() {
    var P = [], N = [], U = [], I = [], parts = {};
    // grid of (rows+1) rings with `seg` points; closed around; fn(row 0..1, angle 0..1) -> [x,y,z, u,v,w]
    function grid(name, rows, seg, fn, open) {
      var base = P.length / 3, first = I.length, cols = open ? seg + 1 : seg, i, j;
      for (i = 0; i <= rows; i++) for (j = 0; j < cols; j++) { var q = fn(i / rows, j / seg); P.push(q[0], q[1], q[2]); U.push(q[3] || 0, q[4] || 0, q[5] || 0); N.push(0, 0, 0); }
      for (i = 0; i < rows; i++) for (j = 0; j < seg; j++) {
        var a = base + i * cols + j, b = base + i * cols + (j + 1) % cols, c = a + cols, d = b + cols;
        I.push(a, c, b, b, c, d);
      }
      for (var k = first; k < I.length; k += 3) {
        var p = I[k] * 3, r = I[k + 1] * 3, s = I[k + 2] * 3;
        var ax = P[r] - P[p], ay = P[r + 1] - P[p + 1], az = P[r + 2] - P[p + 2], bx = P[s] - P[p], by = P[s + 1] - P[p + 1], bz = P[s + 2] - P[p + 2];
        var nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
        [p, r, s].forEach(function (o) { N[o] += nx; N[o + 1] += ny; N[o + 2] += nz; });
      }
      add(name, first);
    }
    function add(name, first) { (parts[name] = parts[name] || []).push([first, I.length - first]); }
    function ball(name, r, rows, seg, amp, seed, sy) {
      grid(name, rows, seg, function (a, b) {
        var t = a * Math.PI, f = -b * Math.PI * 2, x = Math.sin(t) * Math.cos(f), y = Math.cos(t), z = Math.sin(t) * Math.sin(f);
        var k = r * (1 + amp * noise(x * 1.9 + seed, y * 1.9, z * 1.9) + amp * 0.4 * noise(x * 5 + seed, y * 5, z * 5));
        return [x * k, y * k * (sy || 1), z * k, 0, 0, 0];
      });
    }
    function lathe(name, prof, seg, wob) {
      grid(name, prof.length - 1, seg, function (a, b) {
        var p = prof[Math.round(a * (prof.length - 1))], f = -b * Math.PI * 2, k = 1 + (wob || 0) * noise(Math.cos(f) * 1.6 + 3, p[1] * 4, Math.sin(f) * 1.6);
        return [Math.cos(f) * p[0] * k, p[1], Math.sin(f) * p[0] * k, b, a, 0];
      });
    }
    // a round (or flat) rod along a list of points; w = how much every ring follows the wind
    function rod(name, pts, seg, flat, wind) {
      var n = pts.length - 1, up = [0, 0, 1];
      grid(name, n + 2, seg, function (a, b) {
        var i = Math.round(a * (n + 2)) - 1, cap = i < 0 || i > n; i = Math.max(0, Math.min(n, i));
        var p = pts[i], q = pts[Math.min(n, i + 1)], o = pts[Math.max(0, i - 1)], d = nrm([q[0] - o[0], q[1] - o[1], q[2] - o[2]]);
        var s = nrm(cross(flat ? p[4] : up, d)), t = cross(d, s), f = -b * Math.PI * 2, r = cap ? 0.001 : p[3], c = Math.cos(f), e = Math.sin(f);
        if (flat) { var pw = 0.45; c = Math.sign(c) * Math.pow(Math.abs(c), pw); e = Math.sign(e) * Math.pow(Math.abs(e), pw); }
        var w = flat ? r * flat : r;
        return [p[0] + s[0] * c * w + t[0] * e * r, p[1] + s[1] * c * w + t[1] * e * r, p[2] + s[2] * c * w + t[2] * e * r, i / n, b, wind ? wind(i / n) : 0];
      });
    }
    function nrm(v) { var l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
    function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }

    ball("low", 0.66, 30, 44, 0.030, 1.3, 0.95);
    ball("mid", 0.475, 28, 40, 0.028, 5.1, 0.97);
    ball("head", 0.365, 28, 40, 0.018, 9.7, 0.98);
    ball("coal", 1, 9, 12, 0.16, 2.2, 0.92);
    // carrot: tapered, ringed, slightly crooked, along +z
    grid("nose", 16, 14, function (a, b) {
      var f = -b * Math.PI * 2, r = 0.074 * Math.pow(1 - a, 0.62) * (1 + 0.07 * Math.sin(a * 34)) + 0.001;
      if (a === 0) r = 0.001;
      return [Math.cos(f) * r + 0.018 * a * a, Math.sin(f) * r - 0.03 * a * a, a * 0.40 - 0.02, a, b, 0];
    });
    // hat: brim with a soft edge, slightly dented crown
    lathe("hat", [[0.001, -0.012], [0.36, -0.012], [0.438, 0.004], [0.455, 0.022], [0.44, 0.04], [0.36, 0.034], [0.268, 0.036], [0.252, 0.06], [0.247, 0.14], [0.246, 0.24], [0.253, 0.36], [0.262, 0.44], [0.258, 0.478], [0.235, 0.497], [0.17, 0.492], [0.001, 0.482]], 40, 0.02);
    lathe("band", [[0.249, 0.045], [0.268, 0.052], [0.266, 0.1], [0.265, 0.142], [0.247, 0.15]], 40, 0.02);
    // fresh snow that has settled on the hat
    grid("cap", 8, 26, function (a, b) {
      var f = -b * Math.PI * 2, r = 0.215 * Math.sin(a * Math.PI / 2) * (1 + 0.13 * noise(Math.cos(f) * 1.7, 4.2, Math.sin(f) * 1.7)), y = 0.482 + 0.085 * Math.pow(Math.cos(a * Math.PI / 2), 0.7) * (1 + 0.3 * noise(Math.cos(f) * 1.2 * a + 7, a * 2, Math.sin(f) * 1.2 * a));
      return [Math.cos(f) * r, y, Math.sin(f) * r, 0, 0, 0];
    });
    var brim = [], i;
    for (i = 0; i <= 14; i++) { var g = -2.5 + i / 14 * 1.9, e = Math.sin(i / 14 * Math.PI); brim.push([Math.cos(g) * 0.355, 0.045, -Math.sin(g) * 0.355, 0.008 + 0.046 * Math.pow(e, 0.6) * (1 + 0.25 * noise(i * 0.9, 1, 2))]); }
    rod("cap", brim, 10);
    // twig arms and legs
    [["armR", 1], ["armL", -1]].forEach(function (d) {
      var k = d[1];
      rod(d[0], [[-0.08 * k, -0.03, 0, 0.042], [0.14 * k, 0.05, 0.02, 0.038], [0.30 * k, 0.08, 0.05, 0.034], [0.47 * k, 0.19, 0.06, 0.029], [0.60 * k, 0.25, 0.05, 0.022], [0.75 * k, 0.40, 0.07, 0.012]], 8);
      rod(d[0], [[0.44 * k, 0.17, 0.06, 0.022], [0.52 * k, 0.32, 0.10, 0.018], [0.52 * k, 0.45, 0.13, 0.010]], 7);
      rod(d[0], [[0.52 * k, 0.21, 0.06, 0.020], [0.68 * k, 0.21, 0.02, 0.016], [0.81 * k, 0.27, 0.01, 0.009]], 7);
    });
    rod("leg", [[0, 0.16, 0, 0.045], [0.012, 0.02, 0.01, 0.042], [-0.012, -0.12, 0, 0.040], [0, -0.30, 0, 0.040]], 8);
    // boots: toe to the front, a flat sole, woolly trim
    grid("boot", 16, 22, function (a, b) {
      var t = a * Math.PI, f = -b * Math.PI * 2, x = Math.sin(t) * Math.cos(f), y = Math.cos(t), z = Math.sin(t) * Math.sin(f);
      var toe = z > 0 ? 1.55 : 0.95, h = z > 0 ? 0.115 - 0.02 * z : 0.125;
      return [x * 0.165 * (1 + 0.12 * Math.max(0, z)), Math.max(-0.095, y * h * 1.22), z * 0.165 * toe, 0, 0, 0];
    });
    lathe("boot", [[0.001, 0.06], [0.142, 0.05], [0.138, 0.13], [0.132, 0.20], [0.001, 0.205]], 18, 0.02);
    grid("fur", 20, 10, function (a, b) {
      var f = a * Math.PI * 2, c = -b * Math.PI * 2, r = 0.036 * (1 + 0.35 * noise(a * 19, b * 6, 1));
      return [Math.cos(f) * (0.132 + Math.cos(c) * r), 0.20 + Math.sin(c) * r * 1.2, Math.sin(f) * (0.132 + Math.cos(c) * r), 0, 0, 0];
    });
    // a little star: two shallow five-pointed pyramids, back to back
    (function () {
      var first = I.length;
      [1, -1].forEach(function (z) { for (var i = 0; i < 10; i++) {
        var a = i * 0.6283, b = a + 0.6283, r = i % 2 ? 0.42 : 1, q = i % 2 ? 1 : 0.42, A = [Math.sin(a) * r, Math.cos(a) * r, 0], B = [Math.sin(b) * q, Math.cos(b) * q, 0], C = [0, 0, 0.36 * z], n = cross([B[0] - A[0], B[1] - A[1], 0], [C[0] - A[0], C[1] - A[1], C[2]]), k = n[2] * z < 0 ? -1 : 1, o = P.length / 3;
        [A, B, C].forEach(function (p) { P.push(p[0], p[1], p[2]); N.push(n[0] * k, n[1] * k, n[2] * k); U.push(0, 0, 0); });
        I.push(o, o + 1, o + 2);
      } });
      add("star", first);
    })();
    // scarf: a thick loop around the neck, two ends that hang over the chest, with a fringe
    grid("scarf", 60, 16, function (a, b) {
      var f = a * Math.PI * 2 + 0.9, c = b * Math.PI * 2, w = 1 + 0.10 * Math.sin(f * 3 + 1) + 0.05 * Math.sin(f * 7);
      var R = 0.315 + Math.cos(c) * 0.088 * w, y = Math.sin(c) * 0.118 * w * (1 - 0.18 * Math.cos(c)) + 0.028 * Math.sin(f * 2 + 0.6);
      return [Math.sin(f) * R, y, Math.cos(f) * R * 0.98, a * 5.2, b, 0];
    });
    [[0.86, 126, 0.095, 0.0], [0.46, 102, 0.088, 0.022]].forEach(function (d) {
      var pts = [], az = d[0], dx = Math.sin(az), dz = Math.cos(az), n = 15;
      for (var k = 0; k <= n; k++) {
        var al = (36 + (d[1] - 36) * k / n) * Math.PI / 180, R = 0.505 + d[3], rr = Math.sin(Math.min(al, 1.62)) * R, yy = al < 1.62 ? Math.cos(al) * R : Math.cos(1.62) * R - (al - 1.62) * R;
        var nn = [dx * Math.sin(al), Math.cos(al), dz * Math.sin(al)];
        pts.push([dx * rr + 0.03 * k / n * dz, yy, dz * rr, 0.026, [nn[0], nn[1], nn[2]]]);
      }
      function wind(t) { return t * t; }
      rod("tail", pts, 12, d[2] / 0.026, wind);
      var e = pts[n], o = pts[n - 1], v = nrm([e[0] - o[0], e[1] - o[1], e[2] - o[2]]), side = nrm(cross(e[4], v));
      for (k = -3; k <= 3; k++) {
        var s = k / 3 * d[2] * 0.86;
        rod("tail", [[e[0] + side[0] * s, e[1] + side[1] * s, e[2] + side[2] * s, 0.013], [e[0] + side[0] * s * 1.04 + v[0] * 0.05, e[1] + side[1] * s * 1.04 + v[1] * 0.05, e[2] + side[2] * s * 1.04 + v[2] * 0.05, 0.012], [e[0] + side[0] * s * 1.12 + v[0] * 0.105, e[1] + side[1] * s * 1.12 + v[1] * 0.105, e[2] + side[2] * s * 1.12 + v[2] * 0.105, 0.009]], 5, 0, function () { return 1.06; });
      }
    });

    var n = P.length / 3, V = new Float32Array(n * 9);
    for (i = 0; i < n; i++) {
      var l = Math.sqrt(N[i * 3] * N[i * 3] + N[i * 3 + 1] * N[i * 3 + 1] + N[i * 3 + 2] * N[i * 3 + 2]) || 1;
      V.set([P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3] / l, N[i * 3 + 1] / l, N[i * 3 + 2] / l, U[i * 3], U[i * 3 + 1], U[i * 3 + 2]], i * 9);
    }
    return { V: V, I: new Uint16Array(I), parts: parts };
  }

  /* ---------- shaders ---------- */
  var VS = "attribute vec3 p,n,u;uniform mat4 M,VP;uniform mat3 NM;uniform vec3 W;varying vec3 vW,vN,vL,vU;" +
    "void main(){vec4 q=M*vec4(p,1.);q.xyz+=W*u.z;vW=q.xyz;vN=NM*n;vL=p;vU=u;gl_Position=VP*q;}";
  // The noise comes from a small texture and every material is a row of numbers (MAT), so the shader stays short:
  // graphics drivers on Windows need seconds to compile long ones.
  var FS = [
    "precision highp float;",
    "varying vec3 vW,vN,vL,vU;",
    "uniform sampler2D uN;uniform vec3 uEye,uAcc,uSeed,uOwn,uBC,uBN,uCk,uAl;uniform float uMat,uHat;uniform vec4 uA,uB,uC,uMt,uBp;",
    "vec2 nq(vec3 i){return (i.xy+vec2(37.,17.)*i.z+.5)/256.;}",
    "float no(vec3 x){vec3 i=floor(x),f=x-i;f=f*f*(3.-2.*f);vec2 t=texture2D(uN,nq(i)+f.xy/256.).xy;return mix(t.x,t.y,f.z);}",
    "vec3 bump(vec3 p,vec3 n,float f,float a){vec3 q=p*f+uSeed;const vec2 k=vec2(1.,-1.);const float e=.35;vec3 g=k.xyy*no(q+k.xyy*e)+k.yyx*no(q+k.yyx*e)+k.yxy*no(q+k.yxy*e)+k.xxx*no(q+k.xxx*e);return normalize(n-a*(g-n*dot(g,n)));}",
    // how much a snowball hides of the sky, and the soft shadow it throws
    "float occ(vec3 p,vec3 n,vec4 s){vec3 d=s.xyz-p;float l=length(d),r=s.w/l;return clamp(dot(n,d/l)*.62+.38,0.,1.)*min(r*r,1.);}",
    "float shad(vec3 p,vec3 l,vec4 s){vec3 o=p-s.xyz;float b=dot(o,l);return max(step(0.,b),smoothstep(-.10,.16,sqrt(max(dot(o,o)-b*b,0.))-s.w));}",
    "void main(){",
    "  vec3 n=normalize(vN),V=normalize(uEye-vW),L=normalize(vec3(-.52,.78,.62));",
    "  n*=sign(dot(n,V)+1e-4);",
    "  float ao=(1.-uOwn.x*.78*occ(vW,n,uA))*(1.-uOwn.y*.78*occ(vW,n,uB))*(1.-uOwn.z*.72*occ(vW,n,uC));",
    "  float sh=mix(1.,shad(vW,L,uA),uOwn.x)*mix(1.,shad(vW,L,uB),uOwn.y)*mix(1.,shad(vW,L,uC),uOwn.z);",
    // the brim of the hat shades the face
    "  float bt=dot(uBC-vW,uBN),bs=bt/max(dot(L,uBN),.05);",
    "  sh*=mix(1.,smoothstep(.33,.52,length(vW+L*bs-uBC)),uHat*step(0.,bs));",
    "  ao*=1.-uHat*.42*smoothstep(.34,.0,bt)*smoothstep(.62,.30,length(vW-uBC));",
    "  n=bump(vL,n,uBp.x,uBp.y);n=bump(vL,n,uBp.z,uBp.w);",
    "  float v=no(vL*uBp.x*1.3+uSeed+5.),wrap=uMt.y,sheen=uMt.z,ro=uMt.x;",
    "  vec3 al=uAl*(1.+(v-.5)*min(uBp.y*1.1,.9)),sp=vec3(uMt.w);",
    "  if(uMat<.5){float c=min(length(vL-uCk),length(vL-vec3(-uCk.x,uCk.yz)));al=mix(al,vec3(1.,.40,.30),step(.001,uCk.x)*.50*smoothstep(.115,.015,c));}",   // rosy cheeks
    "  else if(uMat>1.5&&uMat<2.5)al*=.82+.18*sin(vU.x*34.+1.2);",                                                                                          // rings of the carrot
    "  else if(uMat>4.5&&uMat<5.5){",                                                                                                                       // knitting: rows of v-stitches, white stripes at the ends
    "    float m=step(.5,uSeed.y),z=abs(fract(vU.y*(8.+2.*m))-.5)*2.,st=fract(vU.x*(13.+9.*m)+z*.55);",
    "    float k=smoothstep(0.,.35,st)*smoothstep(1.,.65,st)*smoothstep(1.02,.7,z)*smoothstep(-.1,.28,z);",
    "    float w=m*step(vU.z,1.04)*step(.745,vU.x)*step(vU.x,.925)*step(.5,fract((vU.x-.74)*10.6));",
    "    al=mix(uAcc*(.42+.62*k),vec3(.93)*(.45+.6*k),w);n=normalize(n+vec3(0.,.22*(k-.5),0.));",
    "  }else if(uMat>6.5&&uMat<7.5)al*=mix(.16,1.,smoothstep(-.075,-.045,vL.y));",                                                                          // dark soles
    "  float nl=dot(n,L),nv=max(dot(n,V),.02),df=clamp((nl+wrap)/(1.+wrap),0.,1.);sh=mix(sh,1.,wrap*.35);",
    "  vec3 H=normalize(L+V);float nh=max(dot(n,H),0.),a2=ro*ro*ro*ro,dd=nh*nh*(a2-1.)+1.,fr=pow(1.-max(dot(V,H),0.),5.);",
    "  float D=a2/(3.1416*dd*dd),G=.25/mix(max(nl,.02)*nv,1.,ro*ro*.5),up=n.y*.5+.5,rim=pow(1.-nv,2.6);",
    "  vec3 col=al*df*sh*vec3(1.42,1.385,1.335)+(sp+(1.-sp)*fr)*D*G*max(nl,0.)*sh*1.5;",
    "  col+=al*mix(vec3(.34,.35,.38),vec3(.33,.41,.58),up)*ao*.56;",                                                                                        // snow below, night sky above
    "  col+=mix(vec3(1.),al*1.6+.12,.55)*(uAcc+vec3(0.,.16,.035)*uAcc.r)*(rim*1.5+.16*pow(1.-nv,1.2))*smoothstep(-.1,.9,dot(n,vec3(.894,.104,-.436)))*1.35*ao;",   // the glow of the ring from behind
    "  col+=vec3(.75,.85,1.)*rim*smoothstep(0.,1.,dot(n,vec3(-.781,.488,-.390)))*(.20+sheen)*ao+sheen*vec3(.6,.63,.7)*pow(1.-nv,3.)*(.35+.65*max(nl,0.))*ao;",
    "  vec4 g=texture2D(uN,nq(floor(vL*58.+uSeed*9.)));col+=step(uMat,.5)*step(.955,g.z)*pow(max(dot(normalize(vec3(g.w,g.x,g.y)-.5+n*.55),H),0.),26.)*2.2*sh;",    // sparkling crystals
    "  gl_FragColor=vec4(pow(1.-exp(-col*1.18),vec3(.4545)),1.);",
    "}"].join("\n");
  //          colour (null: the accent colour)  roughness, softness, fuzz, shine     bump: size, depth, size, depth
  var MAT = [[[0.90, 0.925, 0.965], 1,          [0.50, 0.30, 0.00, 0.030],           [7.5, 0.16, 24, 0.13]],     // 0 snow
             [[0.016, 0.016, 0.017], 1,         [0.28, 0.12, 0.00, 0.100],           [3, 0.50, 9, 0.12]],        // 1 coal
             [[1.0, 0.31, 0.045], 1,            [0.42, 0.25, 0.00, 0.045],           [16, 0.08, 1, 0]],          // 2 carrot
             [[0.26, 0.14, 0.072], 1,           [0.70, 0.12, 0.12, 0.030],           [24, 0.40, 1, 0]],          // 3 twigs
             [[0.028, 0.027, 0.030], 1,         [0.75, 0.12, 0.34, 0.030],           [60, 0.12, 1, 0]],          // 4 felt
             [null, 1,                          [0.85, 0.25, 0.22, 0.030],           [1, 0, 1, 0]],              // 5 scarf
             [null, 0.92,                       [0.55, 0.12, 0.10, 0.030],           [30, 0.05, 1, 0]],          // 6 hat band
             [null, 0.62,                       [0.32, 0.12, 0.05, 0.050],           [14, 0.08, 1, 0]],          // 7 rubber boots
             [[0.80, 0.80, 0.82], 1,            [0.70, 0.50, 0.20, 0.030],           [30, 0.55, 1, 0]],          // 8 wool
             [[1.0, 0.60, 0.10], 1,             [0.34, 0.55, 0.10, 0.350],           [1, 0, 1, 0]]];             // 9 gold

  function cssColor(name, fallback) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim(), m = /^#([0-9a-f]{6})$/i.exec(v) || /^#([0-9a-f]{6})$/i.exec(fallback), k = parseInt(m[1], 16);
    return [(k >> 16 & 255) / 255, (k >> 8 & 255) / 255, (k & 255) / 255].map(function (c) { return Math.pow(c, 2.2); });
  }

  window.DA_Snowman = function (canvas) {
    var gl = null;
    try { gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "low-power" }); } catch (e) { gl = null; }
    if (!gl) return null;
    var par = gl.getExtension("KHR_parallel_shader_compile"), pr = gl.createProgram(), so = [];
    [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(function (d) { var o = gl.createShader(d[0]); gl.shaderSource(o, d[1]); gl.compileShader(o); gl.attachShader(pr, o); so.push(o); });
    ["p", "n", "u"].forEach(function (k, i) { gl.bindAttribLocation(pr, i, k); });
    gl.linkProgram(pr);
    var api = { half: HALF, middle: MIDDLE, ground: GROUND, lost: false, ready: false, failed: false }, m = null, U = {}, acc = null;
    canvas.addEventListener("webglcontextlost", function (e) { e.preventDefault(); api.lost = true; });
    // call this now and then until api.ready (or api.failed): the driver compiles in the background meanwhile
    api.check = function () {
      if (api.ready || api.failed || api.lost) return;
      if (par && !gl.getProgramParameter(pr, par.COMPLETION_STATUS_KHR)) return;
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { api.failed = true; if (window.DA_DEBUG) console.warn(so.map(function (o) { return gl.getShaderInfoLog(o); }).join("\n") + gl.getProgramInfoLog(pr)); return; }
      setup();
      api.ready = true;
    };

    function setup() {
    gl.useProgram(pr);
    m = build();
    ["M", "VP", "NM", "W", "uN", "uEye", "uAcc", "uAl", "uMt", "uBp", "uSeed", "uOwn", "uBC", "uBN", "uCk", "uMat", "uHat", "uA", "uB", "uC"].forEach(function (k) { U[k] = gl.getUniformLocation(pr, k); });
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, m.V, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.I, gl.STATIC_DRAW);
    [0, 1, 2].forEach(function (i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); });
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);

    // a long lens, slightly from above
    var dist = 15, tilt = 0.13, near = 9, far = 21, k = HALF / dist;
    var proj = new Float32Array([1 / k, 0, 0, 0, 0, 1 / k, 0, 0, 0, 0, -(far + near) / (far - near), -1, 0, 0, -2 * far * near / (far - near), 0]);
    var VP = mul(proj, mul(T(0, 0, -dist), RX(tilt))), eye = [0, Math.sin(tilt) * dist, Math.cos(tilt) * dist];
    gl.uniformMatrix4fv(U.VP, false, VP);
    gl.uniform3fv(U.uEye, eye);
    acc = cssColor("--orange", "#ff5a1f");
    gl.uniform3fv(U.uAcc, acc);
    // 3D noise packed into one picture: layer z is shifted by (37, 17) pixels
    var R = new Uint8Array(65536), px = new Uint8Array(262144), i, seed = 9;
    for (i = 0; i < 65536; i++) { seed = seed * 16807 % 2147483647; R[i] = seed >> 7 & 255; }
    for (i = 0; i < 65536; i++) { px[i * 4] = R[i]; px[i * 4 + 1] = R[((i >> 8) + 17 & 255) << 8 | (i & 255) + 37 & 255]; px[i * 4 + 2] = R[(i * 7 + 911) & 65535]; px[i * 4 + 3] = R[(i * 13 + 377) & 65535]; }
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.uniform1i(U.uN, 0);
    }

    function part(name, M, mat, own, o) {
      o = o || {};
      gl.uniformMatrix4fv(U.M, false, M);
      gl.uniformMatrix3fv(U.NM, false, normalMatrix(M));
      var t = MAT[mat], al = t[0] || acc;
      gl.uniform1f(U.uMat, mat);
      gl.uniform3f(U.uAl, al[0] * t[1], al[1] * t[1], al[2] * t[1]); gl.uniform4fv(U.uMt, t[2]); gl.uniform4fv(U.uBp, t[3]);
      gl.uniform3fv(U.uOwn, own);
      gl.uniform3fv(U.W, o.wind || [0, 0, 0]);
      gl.uniform3fv(U.uSeed, o.seed || [0, 0, 0]);
      gl.uniform3fv(U.uCk, o.cheeks || [0, 0, 0]);
      gl.uniform1f(U.uHat, o.hat ? 1 : 0);
      m.parts[name].forEach(function (r) { gl.drawElements(gl.TRIANGLES, r[1], gl.UNSIGNED_SHORT, r[0] * 2); });
    }


    /* pose: roll (radians on the screen), yaw, stretch, bob, waddle, step [l,r] = [forward, up], legs 0..1, kick [l,r],
       arm {l:[swing, raise], r:[…]}, head [yaw, pitch, roll], hat [lift, tilt, slid over the eyes 0..1], dizzy 0..1 (stars around the head), time, eyes 0..1.4, mouth 0 smile … 1 "o", wind [x,z] */
    api.draw = function (s) {
      if (api.lost || !api.ready) return;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      var q = 1 / Math.sqrt(s.stretch), base = chain(RZ(-s.roll), RY(s.yaw), T(0, GROUND - MIDDLE, 0), S(q, s.stretch, q), T(0, -GROUND, 0));
      var body = chain(base, T(0, s.bob, 0), RZ(s.waddle));
      var low = body, mid = chain(body, T(0, 0.80, 0), RZ(s.waddle * 0.5)), head = chain(mid, T(0, 0.70, 0.01), RY(s.head[0]), RX(s.head[1]), RZ(s.head[2]));
      var nod = s.hat[2] || 0, hat = chain(head, T(0, 0.262 + s.hat[0] - 0.135 * nod, -0.012 + 0.075 * nod), RZ(-0.11 + s.hat[1]), RX(-0.09 + 0.40 * nod));
      var A = at(low, 0, 0, 0), B = at(mid, 0, 0, 0), C = at(head, 0, 0, 0), bc = at(hat, 0, 0, 0), bt = at(hat, 0, 1, 0);
      gl.uniform4f(U.uA, A[0], A[1], A[2], 0.64); gl.uniform4f(U.uB, B[0], B[1], B[2], 0.465); gl.uniform4f(U.uC, C[0], C[1], C[2], 0.36);
      gl.uniform3fv(U.uBC, bc); gl.uniform3f(U.uBN, bt[0] - bc[0], bt[1] - bc[1], bt[2] - bc[2]);

      part("low", low, 0, [0, 1, 0], { seed: [3, 0, 1] });
      part("mid", mid, 0, [1, 0, 1], { seed: [7, 0, 2] });
      part("head", head, 0, [0, 1, 0], { seed: [1, 0, 8], cheeks: [0.205, -0.050, 0.290], hat: true });
      part("hat", hat, 4, [0, 0, 0]);
      part("band", hat, 6, [0, 0, 0]);
      part("cap", hat, 0, [0, 0, 0], { seed: [2, 0, 5] });

      part("nose", chain(head, T(0, 0.0, 0.335), RX(0.10), RY(0.04)), 2, [0, 0, 0], { hat: true });
      var e = 0.055, open = Math.max(0.08, s.eyes), i, a;
      [-1, 1].forEach(function (d) { part("coal", chain(head, T(0.130 * d, 0.090, 0.320), RY(0.38 * d), S(e * (0.9 + 0.1 * open), e * open * 1.12, e * 0.6)), 1, [0, 0, 0], { seed: [d, 0, 0] }); });
      for (i = 0; i < 6; i++) {                          // six little stones: a smile that turns into an "o"
        a = -0.95 + i / 5 * 1.9;
        var sx = Math.sin(a) * 0.165, sy = 0.005 - Math.cos(a) * 0.155, ox = Math.cos(i / 6 * 6.283) * 0.052, oy = -0.165 + Math.sin(i / 6 * 6.283) * 0.058;
        var x = sx + (ox - sx) * s.mouth, y = sy + (oy - sy) * s.mouth, z = Math.sqrt(Math.max(0.01, 0.131 - x * x - y * y));
        part("coal", chain(head, T(x, y, z), S(0.021, 0.021, 0.014)), 1, [0, 0, 0], { seed: [i, 0, 3] });
      }
      [[0.13, 0], [-0.035, 0], [-0.20, 0]].forEach(function (b, j) { part("coal", chain(mid, T(0, b[0], Math.sqrt(0.219 - b[0] * b[0])), RX(-b[0] * 1.9), S(0.05, 0.05, 0.028)), 1, [0, 0, 0], { seed: [j, 0, 6] }); });
      part("coal", chain(low, T(0, 0.27, 0.575), RX(-0.4), S(0.054, 0.054, 0.03)), 1, [0, 0, 0], { seed: [5, 0, 6] });

      part("scarf", chain(mid, T(0, 0.385, 0.0), RX(0.06)), 5, [0, 1, 1], { seed: [0, 0, 0] });
      part("tail", mid, 5, [0, 0, 1], { seed: [0, 1, 0], wind: [s.wind[0], Math.abs(s.wind[0]) * 0.35, s.wind[1]] });
      part("armR", chain(mid, T(0.40, 0.10, 0.06), RX(s.arm.r[0]), RZ(s.arm.r[1])), 3, [0, 1, 0]);
      part("armL", chain(mid, T(-0.40, 0.10, 0.06), RX(s.arm.l[0]), RZ(-s.arm.l[1])), 3, [0, 1, 0]);

      if (s.dizzy > 0.03) for (i = 0; i < 5; i++) {       // he sees stars
        a = s.time * 3.6 + i * 1.2566;
        var z5 = 0.105 * Math.min(1, s.dizzy * 3);
        part("star", chain(head, T(Math.sin(a) * 0.60, 0.17 + 0.05 * Math.sin(a * 2 + 1), Math.cos(a) * 0.60), RY(a * 1.7), RZ(a), S(z5, z5, z5)), 9, [0, 0, 0]);
      }

      [-1, 1].forEach(function (d, j) {                  // boots; the twig legs only show when he is lifted up
        var st = s.step[j], hang = s.legs * 0.34, L = chain(base, T(0.27 * d, -0.36, 0.13), RX(s.kick[j]), T(0, -hang, 0));
        if (s.legs > 0.02) part("leg", L, 3, [1, 0, 0]);
        var F = chain(L, T(0, -0.205 + st[1], 0.05 + st[0]), RX(-st[0] * 0.5 - s.legs * 0.25), RY(0.12 * d));
        part("boot", F, 7, [1, 0, 0]);
        part("fur", F, 8, [1, 0, 0], { seed: [d, 0, 0] });
      });
    };
    return api;
  };
})();
