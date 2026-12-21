/* DigitalAdvero — snowman.js
   The snowman as a small flat drawing (canvas 2D) in the colours of the site: two soft snowballs, a knitted hat with a pompom,
   scarf, mittens and boots. Eyes, nose, cheeks and buttons sit on the curve of the snowballs, so he can turn his head and body
   a little without becoming a 3D model.
   window.DA_Snowman(canvas) returns { draw(pose) }. How he moves is decided in snow.js; this file only draws the pose it is given.
   Units: 1 is about the width of his body from the middle to the edge; the origin is the centre of his body, y points down. */
(function () {
  "use strict";
  var FOOT = 0.68, MIDDLE = 0.56, HALF = 1.95;          // ground below the origin; centre of the canvas above it; half of the canvas
  var C = {
    snow: "#ffffff", snow2: "#e9eef6", snow3: "#c9d4e4", edge: "#b4c0d2", ink: "#1c1b1f",
    orange: "#ff5a1f", deep: "#d9430d", dark: "#a5340b", light: "#ff8a55", carrot: "#ff8b2b", carrot2: "#e06a10",
    twig: "#8a5a3c", boot: "#93300c", boot2: "#6e2107", cheek: "rgba(255,112,72,.34)"
  };

  window.DA_Snowman = function (canvas) {
    var g = canvas.getContext && canvas.getContext("2d");
    if (!g) return null;
    var PI2 = Math.PI * 2;

    function dot(x, y, rx, ry, fill, rot) { g.beginPath(); g.ellipse(x, y, Math.max(0.001, rx), Math.max(0.001, ry), rot || 0, 0, PI2); g.fillStyle = fill; g.fill(); }
    function line(pts, w, color) { g.beginPath(); g.moveTo(pts[0], pts[1]); if (pts.length === 6) g.quadraticCurveTo(pts[2], pts[3], pts[4], pts[5]); else g.lineTo(pts[2], pts[3]); g.lineWidth = w; g.strokeStyle = color; g.stroke(); }
    // a snowball: white, softly shaded away from the light, with a warm touch of the orange ring on the right
    function ball(x, y, rx, ry) {
      var s = g.createRadialGradient(x - rx * 0.30, y - ry * 0.34, rx * 0.30, x - rx * 0.12, y - ry * 0.14, rx * 1.18);
      s.addColorStop(0, C.snow); s.addColorStop(0.55, C.snow); s.addColorStop(0.80, C.snow2); s.addColorStop(1, C.snow3);
      dot(x, y, rx, ry, s);
      g.save(); g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, PI2); g.clip();
      g.beginPath(); g.ellipse(x - rx * 0.045, y - ry * 0.03, rx, ry, 0, -0.95, 0.85); g.lineWidth = 0.05; g.strokeStyle = "rgba(255,138,85,.42)"; g.stroke();
      g.restore();
      g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, PI2); g.lineWidth = 0.018; g.strokeStyle = C.edge; g.stroke();
    }
    // a point on a snowball that is turned by yaw: lon/lat in radians; k is how much it faces us
    function on(cx, cy, rx, ry, lon, lat) { return { x: cx + Math.sin(lon) * Math.cos(lat) * rx, y: cy - Math.sin(lat) * ry, k: Math.cos(lon) }; }

    function arm(side, yaw, swing, raise) {
      var p = on(0, 0, 0.58, 0.55, side * 1.38 + yaw, 0.36), c = Math.cos(yaw), out = side * (0.35 + 0.65 * c), L = 0.44;
      var hx = p.x + out * Math.cos(raise) * L + Math.sin(yaw) * swing * 0.16, hy = p.y - Math.sin(raise) * L + 0.03, mx = (p.x + hx) / 2, my = (p.y + hy) / 2 + 0.05;
      line([p.x - out * 0.05, p.y, mx, my, hx, hy], 0.072, C.twig);
      line([mx + out * 0.03, my - 0.02, mx + out * 0.12, my - 0.12], 0.045, C.twig);
      var a = Math.atan2(hy - my, hx - mx);                                             // mitten with a thumb
      g.save(); g.translate(hx, hy); g.rotate(a);
      dot(0.055, -0.085, 0.062, 0.045, C.deep, -0.7); dot(0.09, 0, 0.125, 0.108, C.orange); dot(0.075, 0.035, 0.09, 0.06, C.deep); dot(0.10, -0.012, 0.105, 0.075, C.orange);
      g.beginPath(); g.ellipse(-0.012, 0, 0.034, 0.088, 0, 0, PI2); g.fillStyle = "#fff"; g.fill();
      g.restore();
    }
    function foot(side, yaw, step, legs, kick) {
      var x = side * 0.25 * (0.45 + 0.55 * Math.cos(yaw)) + Math.sin(yaw) * (0.05 + step[0]), y = 0.575 - step[1] + legs * 0.13;
      g.save(); g.translate(x, 0.42); g.rotate(kick); g.translate(0, y - 0.42);
      if (legs > 0.03) line([0, -0.20, 0, 0], 0.07, C.twig);
      var t = Math.sin(yaw) * 0.075;
      dot(t, 0.035, 0.205, 0.072, C.boot2); dot(t * 0.9, 0.0, 0.19, 0.105, C.boot); dot(t * 0.4, -0.075, 0.115, 0.045, "#fff");
      g.restore();
    }
    function scarfEnd(x, y, len, w, wind, lift) {                                       // hanging end with a stripe and a fringe
      var bx = x + wind * 0.75, by = y + len * (1 - Math.abs(wind) * 0.35) - lift, cx = x + wind * 0.12, cy = y + len * 0.55, i;
      var a = Math.atan2(by - cy, bx - cx), nx = -Math.sin(a), ny = Math.cos(a), ux = Math.cos(a), uy = Math.sin(a);
      for (i = -1; i <= 1; i++) line([bx + nx * w * 0.32 * i, by + ny * w * 0.32 * i, bx + nx * w * 0.36 * i + ux * 0.075, by + ny * w * 0.36 * i + uy * 0.075], w * 0.22, C.deep);
      g.lineCap = "butt"; line([x, y, cx, cy, bx, by], w, C.orange);
      line([x + w * 0.30, y, cx + nx * -w * 0.32, cy + ny * -w * 0.32, bx - nx * w * 0.34, by - ny * w * 0.34], w * 0.30, C.deep);
      line([bx - ux * 0.13, by - uy * 0.13, bx - ux * 0.075, by - uy * 0.075], w, "#fff"); g.lineCap = "round";
    }

    /* pose: roll (radians), yaw, stretch, bob, waddle, step [l,r] = [forward, up], legs 0..1, kick [l,r], arm {l:[swing, raise], r:[…]},
       head [yaw, pitch, roll], hat [lift, tilt, slid over the eyes 0..1], eyes 0..1.3, mouth 0 smile … 1 "o", ouch (eyes squeezed), wind [x] */
    var api = { half: HALF, middle: MIDDLE, foot: FOOT };
    api.draw = function (s) {
      var S = canvas.width / (2 * HALF), q = 1 / Math.sqrt(s.stretch), yaw = Math.max(-1.05, Math.min(1.05, s.yaw)), i, p;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height);
      g.setTransform(S, 0, 0, S, canvas.width / 2, canvas.height / 2);
      g.lineCap = g.lineJoin = "round";
      g.rotate(s.roll); g.translate(0, MIDDLE);
      g.translate(0, FOOT); g.scale(q, s.stretch); g.translate(0, -FOOT);
      var far = yaw >= 0 ? -1 : 1, A = function (d) { var a = d < 0 ? s.arm.l : s.arm.r; arm(d, yaw, a[0], a[1]); };

      foot(far, yaw, s.step[far < 0 ? 0 : 1], s.legs, s.kick[0]); foot(-far, yaw, s.step[far < 0 ? 1 : 0], s.legs, s.kick[1]);
      g.save(); g.translate(0, FOOT); g.rotate(s.waddle); g.translate(0, -FOOT - s.bob);
      if (Math.abs(yaw) > 0.35) A(far);
      ball(0, 0, 0.64, 0.585);
      [0.16, -0.20].forEach(function (lat) { p = on(0, 0, 0.62, 0.57, yaw, lat); dot(p.x, p.y, 0.052 * (0.45 + 0.55 * p.k), 0.054, C.ink); dot(p.x - 0.015, p.y - 0.017, 0.013, 0.013, "rgba(255,255,255,.7)"); });

      // head, a bit loose on the shoulders
      g.save(); g.translate(0, -0.42); g.rotate(s.head[2] + s.waddle * 0.4); g.translate(0, 0.42);
      var hy = -0.90, R = 0.565, Ry = 0.525, Y = Math.max(-1.25, Math.min(1.25, yaw + s.head[0])), P = -s.head[1];
      ball(0, hy, R, Ry);
      [-1, 1].forEach(function (d) { p = on(0, hy, R, Ry, d * 0.78 + Y, -0.34 + P); if (p.k > 0.08) dot(p.x, p.y, 0.105 * Math.min(1, p.k * 1.15), 0.066, C.cheek); });
      p = on(0, hy, R, Ry, Y, -0.50 + P);                                               // mouth
      if (s.mouth > 0.35) dot(p.x, p.y + 0.01, 0.046, 0.060 * s.mouth, "#5b1c10");
      else { g.beginPath(); g.ellipse(p.x, p.y - 0.055, 0.085 * (0.5 + 0.5 * p.k), 0.072, 0, 0.35, Math.PI - 0.35); g.lineWidth = 0.032; g.strokeStyle = C.ink; g.stroke(); }
      [-1, 1].forEach(function (d) {                                                    // eyes: big and shiny
        p = on(0, hy, R, Ry, d * 0.42 + Y, -0.06 + P); if (p.k < 0.05) return;
        var k = Math.min(1, p.k * 1.12), o = s.eyes;
        g.lineWidth = 0.036; g.strokeStyle = C.ink;
        if (s.ouch) { g.beginPath(); g.moveTo(p.x - 0.058 * d * k, p.y - 0.055); g.lineTo(p.x + 0.045 * d * k * -1 * -1, p.y); g.lineTo(p.x - 0.058 * d * k, p.y + 0.055); g.stroke(); }
        else if (o < 0.35) { g.beginPath(); g.ellipse(p.x, p.y - 0.01, 0.068 * k, 0.045, 0, 0.15, Math.PI - 0.15); g.stroke(); }
        else { dot(p.x, p.y, 0.083 * k, 0.116 * Math.min(1.12, o), C.ink); dot(p.x - 0.026 * k, p.y - 0.045, 0.031 * k, 0.036, "#fff"); dot(p.x + 0.028 * k, p.y + 0.046, 0.015 * k, 0.016, "rgba(255,255,255,.85)"); }
      });
      // carrot
      p = on(0, hy, R, Ry, Y, -0.22 + P);
      var side = Y >= 0 ? 1 : -1, tx = p.x + Math.sin(Y) * 0.30 + side * 0.085 * (1 - Math.abs(Math.sin(Y))), ty = p.y + 0.045, na = Math.atan2(ty - p.y, tx - p.x), nl = Math.hypot(tx - p.x, ty - p.y);
      g.save(); g.translate(p.x, p.y); g.rotate(na);
      g.beginPath(); g.moveTo(0, -0.070); g.quadraticCurveTo(nl * 0.7, -0.050, nl + 0.03, -0.010); g.quadraticCurveTo(nl + 0.055, 0.005, nl + 0.02, 0.018); g.quadraticCurveTo(nl * 0.6, 0.060, 0, 0.070); g.ellipse(0, 0, 0.055, 0.070, 0, Math.PI / 2, Math.PI * 1.5); g.closePath(); g.fillStyle = C.carrot; g.fill();
      if (nl > 0.16) { line([nl * 0.32, -0.052, nl * 0.32, -0.012], 0.016, C.carrot2); line([nl * 0.58, 0.040, nl * 0.58, 0.008], 0.016, C.carrot2); }
      g.restore();

      // knitted hat: can hop, tilt and slide over the eyes
      g.save(); g.translate(0, hy - 0.285 - s.hat[0] + s.hat[2] * 0.30); g.rotate(-0.09 + s.hat[1]); g.scale(0.93, 0.93);
      var hs = Math.sin(Y) * 0.05;
      dot(hs * 0.6 - 0.02, -0.52, 0.170, 0.160, C.edge); dot(hs * 0.6 - 0.02, -0.52, 0.155, 0.145, "#fff"); dot(hs * 0.6 + 0.025, -0.485, 0.105, 0.095, C.snow2); dot(hs * 0.6 - 0.045, -0.545, 0.095, 0.085, "#fff");
      g.beginPath(); g.moveTo(-0.515, 0.02); g.bezierCurveTo(-0.52, -0.30, -0.27, -0.455, 0, -0.455); g.bezierCurveTo(0.27, -0.455, 0.52, -0.30, 0.515, 0.02); g.closePath(); g.fillStyle = C.orange; g.fill();
      g.save(); g.clip(); dot(0.40, 0.0, 0.26, 0.42, C.deep, 0.35); for (i = -2; i <= 2; i++) line([i * 0.17 + hs * 1.5, 0.05, i * 0.155 + hs * 1.5, -0.24, i * 0.055 + hs, -0.46], 0.022, i > 0 ? C.dark : C.deep); g.restore();
      g.beginPath(); g.moveTo(-0.535, 0.005); g.quadraticCurveTo(0, 0.135, 0.535, 0.005); g.lineWidth = 0.17; g.strokeStyle = C.deep; g.stroke();
      g.beginPath(); g.moveTo(-0.535, -0.018); g.quadraticCurveTo(0, 0.112, 0.535, -0.018); g.lineWidth = 0.125; g.strokeStyle = C.light; g.stroke();
      for (i = -3; i <= 3; i++) { var rx = i * 0.145 + hs; line([rx, 0.075 - rx * rx * 0.26 - 0.062, rx, 0.075 - rx * rx * 0.26 + 0.058], 0.020, C.deep); }
      g.restore();
      g.restore();

      // scarf over the place where the snowballs meet
      var e = on(0, 0, 0.52, 0.5, 0.62 + yaw, 0.60); if (e.k > -0.1) scarfEnd(e.x, -0.36, 0.44, 0.20 * (0.6 + 0.4 * Math.max(0, e.k)), s.wind[0], 0);
      g.beginPath(); g.moveTo(-0.475, -0.455); g.quadraticCurveTo(0, -0.225, 0.475, -0.455); g.lineWidth = 0.215; g.strokeStyle = C.deep; g.stroke();
      g.beginPath(); g.moveTo(-0.475, -0.480); g.quadraticCurveTo(0, -0.255, 0.465, -0.480); g.lineWidth = 0.150; g.strokeStyle = C.orange; g.stroke();
      for (i = -3; i <= 3; i++) { var sx = i * 0.135 + Math.sin(yaw) * 0.05, sy = -0.352 - sx * sx * 0.52; line([sx - 0.02, sy - 0.062, sx + 0.02, sy + 0.05], 0.020, C.deep); }
      if (Math.abs(yaw) <= 0.35) A(far);
      A(-far);
      g.restore();
    };
    return api;
  };
})();
