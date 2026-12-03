/*!
 * Sigil Loom | MIT License
 * Copyright (c) Sigil Loom contributors
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in
 * all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 * THE SOFTWARE.
 *
 * You may use the generated spell artwork in personal and commercial projects.
 * Browser API: SigilLoom.draw(ctx, { spell: 'orrery', seed: 73 }, phase, size)
 * draws a centered transparent tile at the current origin. Phase is in turns.
 */
"use strict";
globalThis.SigilLoom = (() => {
  const tau = Math.PI * 2;
  const { sin, cos, abs, pow, floor } = Math;
  const fract = (n) => n - floor(n);
  const at = (a, r) => [cos(a) * r, sin(a) * r];
  const catalog = [
    {
      id: "orrery",
      name: "Astral Orrery",
      school: "Celestial",
      ink: "#ffbd69",
      light: "#91cbff",
      seed: 731,
      note: "Gilded orbital bands encircle a captive star.",
    },
    {
      id: "cinder",
      name: "Cinder Vortex",
      school: "Pyromancy",
      ink: "#ff633c",
      light: "#ffe496",
      seed: 2907,
      note: "Tapered ribbons of flame spiral into a molten core.",
    },
    {
      id: "glacier",
      name: "Glacier Crown",
      school: "Cryomancy",
      ink: "#56caff",
      light: "#c3f6ff",
      seed: 412,
      note: "Faceted ice spires rise from a rotating frost seal.",
    },
    {
      id: "tempest",
      name: "Tempest Coil",
      school: "Stormcraft",
      ink: "#8d82ff",
      light: "#8bf4ff",
      seed: 821,
      note: "Forked lightning gathers between three charged nodes.",
    },
    {
      id: "bloom",
      name: "Wisp Bloom",
      school: "Botanical",
      ink: "#66e5b4",
      light: "#f2d595",
      seed: 1502,
      note: "Translucent petals unfold around a ring of drifting pollen.",
    },
    {
      id: "rift",
      name: "Umbra Rift",
      school: "Voidcraft",
      ink: "#ce64ef",
      light: "#ffacbd",
      seed: 617,
      note: "A luminous fault parts the veil, revealing a pocket of stars.",
    },
  ].map(Object.freeze);
  function noise(seed, index) {
    let n = Math.imul((seed | 0) ^ Math.imul(index + 1, 0x9e3779b9), 0x85ebca6b);
    n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  function hslToHex(hue, saturation, lightness) {
    const chroma = saturation * Math.min(lightness, 1 - lightness);
    function channel(offset) {
      const k = (offset + hue / 30) % 12;
      const value = lightness - chroma * Math.max(-1, Math.min(k - 3, 9 - k, 1));
      return Math.round(value * 255).toString(16).padStart(2, "0");
    }
    return "#" + channel(0) + channel(8) + channel(4);
  }
  function paletteForSeed(seed) {
    const hue = 360 * noise(seed, 0);
    const separation = 28 + 110 * noise(seed, 1);
    const direction = noise(seed, 2) < 0.5 ? -1 : 1;
    const accentHue = (hue + direction * separation + 360) % 360;
    return {
      ink: hslToHex(hue, 0.72 + 0.2 * noise(seed, 3), 0.55 + 0.1 * noise(seed, 4)),
      light: hslToHex(accentHue, 0.76 + 0.2 * noise(seed, 5), 0.76 + 0.1 * noise(seed, 6)),
    };
  }
  const colorCache = new Map();
  function rgba(hex, alpha) {
    let rgb = colorCache.get(hex);
    if (!rgb) {
      const n = parseInt(hex.slice(1), 16);
      rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255].join(",");
      if (colorCache.size > 128) colorCache.clear();
      colorCache.set(hex, rgb);
    }
    return "rgba(" + rgb + "," + Math.max(0, Math.min(1, alpha)) + ")";
  }
  function stroke(c, points, color, width, close = false) {
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    if (close) c.closePath();
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  function fill(c, points, color) {
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fillStyle = color;
    c.fill();
  }
  function ellipse(c, x, y, rx, ry, angle, color, width, start = 0, end = tau) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, angle, start, end);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  function glow(c, x, y, r, ink, alpha) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(ink, alpha));
    g.addColorStop(0.36, rgba(ink, alpha * 0.39));
    g.addColorStop(1, rgba(ink, 0));
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  function gem(c, x, y, r, ink, alpha = 1, tilt = 0) {
    c.save();
    c.translate(x, y);
    c.rotate(tilt);
    fill(
      c,
      [
        [0, -r],
        [r * 0.2, -r * 0.2],
        [r * 0.75, 0],
        [r * 0.2, r * 0.2],
        [0, r],
        [-r * 0.2, r * 0.2],
        [-r * 0.75, 0],
        [-r * 0.2, -r * 0.2],
      ],
      rgba(ink, alpha),
    );
    c.restore();
  }
  function trail(c, points, color, width) {
    stroke(c, points, rgba(color, 0.09), width * 6);
    stroke(c, points, rgba(color, 0.23), width * 2.6);
    stroke(c, points, rgba(color, 0.93), width);
  }
  function ringPoint(a, rx, ry, tilt) {
    const x = cos(a) * rx,
      y = sin(a) * ry;
    return [x * cos(tilt) - y * sin(tilt), x * sin(tilt) + y * cos(tilt)];
  }
  function orrery(c, u, t, p) {
    const { ink, light } = p;
    const shift = p.rand(1) * tau,
      phase = t + shift;
    glow(c, 0, 0, 86, ink, 0.25);
    ellipse(c, 0, 0, 70, 70, 0, rgba(ink, 0.36), 0.6);
    ellipse(c, 0, 0, 65, 65, 0, rgba(ink, 0.61), 0.65);
    for (let i = 0; i < 72; i++) {
      const a = (i * tau) / 72 + phase,
        major = i % 6 === 0;
      stroke(
        c,
        [at(a, major ? 66 : 68), at(a, major ? 73 : 70)],
        rgba(ink, major ? 0.9 : 0.51),
        major ? 1.2 : 0.7,
      );
    }
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6 - phase;
      ellipse(c, 0, 0, 61, 61, 0, rgba(ink, 0.8), 1.5, a, a + 0.51);
      const [x, y] = at(a, 67);
      gem(c, x, y, 3.2, light, 0.95, a);
    }
    const axes = [-0.56 + 0.11 * sin(phase), 0.68 + 0.13 * sin(phase), 1.69 + 0.15 * cos(phase)];
    function band(i, front) {
      const tilt = axes[i],
        start = front ? 0 : Math.PI,
        color = i === 1 ? light : ink;
      ellipse(
        c,
        0,
        0,
        76,
        27 + i * 3,
        tilt,
        rgba(color, front ? 0.25 : 0.12),
        4,
        start,
        start + Math.PI,
      );
      ellipse(
        c,
        0,
        0,
        76,
        27 + i * 3,
        tilt,
        rgba(color, front ? 0.98 : 0.66),
        1.1,
        start,
        start + Math.PI,
      );
      ellipse(c, 0, 0, 73, 25 + i * 3, tilt, rgba(color, 0.49), 0.65, start, start + Math.PI);
      const a = fract(u + i / 3 + p.rand(3)) * tau;
      if (sin(a) >= 0 === front) {
        const [x, y] = ringPoint(a, 76, 27 + i * 3, tilt);
        glow(c, x, y, 9, color, 0.7);
        gem(c, x, y, 4.3, "#ffffff");
      }
    }
    axes.forEach((_, i) => band(i, false));
    const sphere = c.createRadialGradient(-8, -10, 1, 0, 0, 22);
    sphere.addColorStop(0, rgba(light, 0.78));
    sphere.addColorStop(0.48, rgba(light, 0.38));
    sphere.addColorStop(1, "#171529");
    c.fillStyle = sphere;
    c.beginPath();
    c.arc(0, 0, 22, 0, tau);
    c.fill();
    ellipse(c, 0, 0, 22, 22, 0, rgba(light, 0.82), 0.95);
    for (let i = 0; i < 5; i++) ellipse(c, 0, 0, 21, 3 + i * 3.4, -0.48, rgba(light, 0.32), 0.65);
    glow(c, -6, -6, 17, ink, 0.85);
    gem(c, -6, -6, 9, "#fff8e2", 1, 0.2);
    axes.forEach((_, i) => band(i, true));
  }
  function cinder(c, u, t, p) {
    const { ink, light } = p;
    glow(c, 0, 0, 86, ink, 0.37);
    for (let i = 0; i < 10; i++) {
      const a = (i * tau) / 10 + t + p.rand(i) * 0.33;
      const len = 1.8 + p.rand(i + 24) * 1.3,
        outer = 56 + 16 * p.rand(i + 41);
      const left = [],
        right = [],
        spine = [];
      for (let k = 0; k <= 33; k++) {
        const h = k / 33,
          r = 7 + outer * pow(h, 0.85);
        const theta = a + len * h + 0.08 * sin(h * 9 - t);
        const width = (2 + 6 * p.rand(i + 57)) * pow(sin(h * Math.PI), 0.8);
        left.push(at(theta, r + width));
        right.push(at(theta, r - width));
        spine.push(at(theta, r + 0.4 * width));
      }
      fill(
        c,
        left.concat(right.reverse()),
        rgba(i % 3 ? ink : light, 0.32 + 0.37 * p.rand(i + 20)),
      );
      stroke(c, spine, rgba(i % 3 ? light : ink, 0.76), 1.05);
      if (i % 2 === 0) stroke(c, left, rgba(ink, 0.74), 1.6);
    }
    for (let i = 0; i < 28; i++) {
      const h = fract(u + p.rand(i + 91)),
        angle = i * 2.399 + t + h * 1.8;
      const r = 17 + 65 * h,
        tip = at(angle, r),
        tail = at(angle - 0.09, r - 4);
      stroke(
        c,
        [tail, tip],
        rgba(light, pow(sin(Math.PI * h), 2) * 0.85),
        0.7 + p.rand(i + 121) * 1.25,
      );
    }
    glow(c, 0, 0, 25, light, 0.95);
    gem(c, 0, 0, 12, "#fff5ce", 1, -0.45);
  }
  function glacier(c, u, t, p) {
    const { ink, light } = p,
      phase = t + p.rand(2) * tau;
    glow(c, 0, 10, 74, ink, 0.27);
    for (let j = 0; j < 3; j++)
      ellipse(c, 0, 35, 54 + j * 4, 12 + j * 2, 0, rgba(ink, 0.5 - j * 0.1), 0.9);
    for (let j = 0; j < 12; j++) {
      const a = (j * tau) / 12 - phase,
        [x, y] = ringPoint(a, 59, 15, 0);
      gem(c, x, 35 + y, 2.3, light, 0.82);
    }
    const spires = [
      [-26, 19, -0.64, 45],
      [22, 18, 0.68, 53],
      [-16, 15, -0.29, 75],
      [14, 15, 0.29, 68],
      [0, 24, 0.04, 91],
      [-27, 27, -0.88, 39],
      [22, 29, 0.87, 40],
      [-6, 33, -0.39, 51],
    ];
    spires.forEach(([x, y, lean, height], i) => {
      const h = height * (0.91 + 0.09 * sin(phase + i) + 0.05 * p.rand(i + 20)),
        w = 7 + h * 0.074;
      c.save();
      c.translate(x, y + 1.8 * sin(phase + i));
      c.rotate(lean);
      const tip = [0, -h],
        l = [-w, -h * 0.54],
        r = [w, -h * 0.6],
        base = [0, 3],
        ridge = [w * 0.2, -h * 0.68];
      fill(c, [tip, l, base, r], "#16314b");
      fill(c, [tip, l, base, ridge], rgba(ink, 0.73));
      fill(c, [tip, ridge, r], rgba(light, 0.86));
      fill(c, [ridge, base, r], rgba(ink, 0.35));
      stroke(c, [l, tip, r, base, l], rgba(light, 0.77), 0.8);
      stroke(c, [tip, ridge, base], rgba(light, 0.72), 0.75);
      gem(c, -w * 0.4, -h * 0.7, 2.8, light, 0.6 + 0.35 * sin(phase + i));
      c.restore();
    });
  }
  function tempest(c, u, t, p) {
    const { ink, light } = p,
      offset = p.rand(70) * tau;
    glow(c, 0, 0, 79, ink, 0.32);
    for (let k = 0; k < 3; k++) {
      const a = t + (k * tau) / 3 + offset,
        pts = [];
      const end = a + tau / 3;
      for (let j = 0; j <= 24; j++) {
        const h = j / 24,
          theta = a + (end - a) * h;
        const jag = (p.rand(k * 60 + j) - 0.5) * 26 + 8 * sin(t * 3 + j * 1.9);
        pts.push(at(theta, 55 + sin(h * Math.PI) * jag));
      }
      trail(c, pts, ink, 1.8);
      stroke(c, pts, rgba(light, 0.92), 0.65);
      for (let j = 4; j < 22; j += 6) {
        const [x, y] = pts[j],
          theta = a + ((end - a) * j) / 24;
        const fork = [pts[j], at(theta + 0.07, 47), at(theta + 0.02, 42), at(theta + 0.23, 31)];
        stroke(c, fork, rgba(light, 0.56), 0.85);
        glow(c, x, y, 6, ink, 0.5);
      }
      const [x, y] = pts[0];
      glow(c, x, y, 18, light, 0.85);
      gem(c, x, y, 8, "#f1ffff", 1, a);
      const bolt = [];
      for (let j = 0; j < 15; j++) {
        const h = j / 14;
        bolt.push(
          at(
            a + 0.72 * h + (p.rand(j + 130 + k * 20) - 0.5) * 0.44 * sin(h * Math.PI),
            55 * (1 - h),
          ),
        );
      }
      trail(c, bolt, light, 1.35);
    }
    glow(c, 0, 0, 14, light, 0.84);
    gem(c, 0, 0, 8, "#ffffff", 1);
  }
  function bloom(c, u, t, p) {
    const { ink, light } = p,
      shift = p.rand(12) * tau;
    glow(c, 0, 0, 80, ink, 0.23);
    for (let layer = 0; layer < 3; layer++) {
      const count = layer === 2 ? 6 : 9;
      for (let i = 0; i < count; i++) {
        const a = (i * tau) / count + layer * 0.49 + shift + (layer % 2 ? -1 : 1) * 0.12 * sin(t);
        const h = (67 - layer * 17) * (0.9 + 0.11 * sin(t + i * 0.63) + 0.08 * p.rand(i + 14));
        const w = (16 - layer * 3) * (0.86 + 0.14 * cos(t + i)),
          bend = 9 * sin(t + a);
        c.save();
        c.rotate(a);
        c.beginPath();
        c.moveTo(0, 0);
        c.bezierCurveTo(-w * 1.5, -h * 0.42, bend - w, -h * 0.73, bend, -h);
        c.bezierCurveTo(bend + w * 0.3, -h * 0.82, w * 1.8, -h * 0.42, 0, 0);
        const wash = c.createLinearGradient(0, 0, bend, -h);
        wash.addColorStop(0, rgba(ink, 0.48));
        wash.addColorStop(0.58, rgba(ink, 0.12));
        wash.addColorStop(1, rgba(layer === 2 ? light : ink, 0.67));
        c.fillStyle = wash;
        c.fill();
        c.strokeStyle = rgba(layer === 2 ? light : ink, 0.77);
        c.lineWidth = 0.85;
        c.stroke();
        c.beginPath();
        c.moveTo(0, -3);
        c.quadraticCurveTo(bend * 0.3 + w * 0.35, -h * 0.6, bend, -h);
        c.strokeStyle = rgba(light, 0.55);
        c.lineWidth = 0.6;
        c.stroke();
        c.restore();
      }
    }
    for (let i = 0; i < 12; i++) {
      const [x, y] = at(t + (i * tau) / 12, 10 + 1.7 * sin(t * 2 + i));
      gem(c, x, y, 2.1, light);
    }
    glow(c, 0, 0, 15, light, 0.87);
    gem(c, 0, 0, 6, "#fff8dc");
  }
  function rift(c, u, t, p) {
    const { ink, light } = p,
      bend = sin(t + p.rand(0) * tau);
    c.save();
    c.rotate(-0.27 + 0.025 * bend);
    glow(c, 0, 0, 79, ink, 0.3);
    const edge = (h, side) => [
      side * (19 + 3 * bend) * pow(Math.max(0, sin(h * Math.PI)), 0.85) +
        5 * sin(h * tau + t) * sin(h * Math.PI),
      -67 + 134 * h,
    ];
    const sides = [-1, 1].map((side) => Array.from({ length: 41 }, (_, i) => edge(i / 40, side)));
    const cavity = sides[0].concat(sides[1].slice().reverse());
    fill(c, cavity, "#171025");
    c.save();
    c.clip();
    for (let i = 0; i < 34; i++) {
      const h = fract(u + p.rand(i + 10)),
        x = p.rand(i + 60) * 44 - 22,
        y = 66 - 132 * h;
      gem(c, x, y, 0.9 + 2 * p.rand(i + 93), light, 0.72 * sin(h * Math.PI));
    }
    c.restore();
    for (const [k, side] of [-1, 1].entries()) {
      trail(c, sides[k], ink, 2.4);
      stroke(c, sides[k], rgba(light, 0.95), 0.8);
      for (let j = 1; j <= 5; j++) {
        const pts = [];
        for (let i = 0; i <= 34; i++) {
          const h = i / 34,
            [x, y] = edge(h, side);
          pts.push([
            x + side * (j * 5 + 5 * sin(h * tau * 2 + t + j)) * sin(h * Math.PI),
            y + 4 * sin(t + j + h * tau) * sin(h * Math.PI),
          ]);
        }
        stroke(c, pts, rgba(j % 2 ? ink : light, 0.61 - j * 0.07), j % 2 ? 1.4 : 0.65);
      }
    }
    for (let i = 0; i < 12; i++) {
      const h = fract(u + p.rand(i + 180)),
        side = i % 2 ? 1 : -1;
      const x = side * (27 + 28 * p.rand(i + 201) + 7 * cos(t + i)),
        y = 58 - 116 * h;
      gem(c, x, y, 2.3 + 3.3 * p.rand(i + 221), ink, sin(h * Math.PI), 0.2);
    }
    c.restore();
  }
  const glyphLimits = Object.freeze({ strokes: 32, points: 256, copies: 8, radius: 60, name: 48 });
  const checkedGlyphs = new WeakSet();
  const strokePaths = new WeakMap();
  const inRange = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
  function readGlyph(raw) {
    if (checkedGlyphs.has(raw)) return raw;
    if (
      !raw ||
      typeof raw.name !== "string" ||
      !raw.name.trim() ||
      raw.name.length > glyphLimits.name ||
      !inRange(raw.copies, 1, glyphLimits.copies) ||
      !inRange(raw.radius, 0, glyphLimits.radius) ||
      !inRange(raw.turns, -2, 2) ||
      typeof raw.sparks !== "boolean" ||
      !Array.isArray(raw.strokes) ||
      !inRange(raw.strokes.length, 1, glyphLimits.strokes)
    )
      throw new TypeError("Invalid drawing");
    const strokes = raw.strokes.map((stroke) => {
      if (
        !stroke ||
        !["line", "fill"].includes(stroke.kind) ||
        !Array.isArray(stroke.points) ||
        !inRange(stroke.points.length, 1, glyphLimits.points)
      )
        throw new TypeError("Invalid stroke");
      const points = stroke.points.map((pt) => {
        if (!Array.isArray(pt) || pt.length !== 2 || !pt.every((n) => inRange(n, 0, 255)))
          throw new TypeError("Invalid point");
        return Object.freeze([pt[0], pt[1]]);
      });
      return Object.freeze({ kind: stroke.kind, points: Object.freeze(points) });
    });
    const glyph = Object.freeze({
      name: raw.name.trim(),
      copies: raw.copies,
      radius: raw.radius,
      turns: raw.turns,
      sparks: raw.sparks,
      strokes: Object.freeze(strokes),
    });
    checkedGlyphs.add(glyph);
    return glyph;
  }
  function paintStrokes(c, strokes, ink, light) {
    c.lineJoin = c.lineCap = "round";
    for (const stroke of strokes) {
      let path = strokePaths.get(stroke);
      const dot = stroke.points.length === 1;
      if (!path) {
        path = new Path2D();
        const [x, y] = stroke.points[0];
        if (dot) path.arc(x, y, 2.4, 0, tau);
        else {
          path.moveTo(x, y);
          for (let i = 1; i < stroke.points.length; i++) path.lineTo(...stroke.points[i]);
          if (stroke.kind === "fill") path.closePath();
        }
        if (Object.isFrozen(stroke)) strokePaths.set(stroke, path);
      }
      if (stroke.kind === "fill" || dot) {
        c.fillStyle = rgba(ink, 0.8);
        c.fill(path, "evenodd");
      }
      c.lineWidth = 8;
      c.strokeStyle = rgba(ink, 0.24);
      c.stroke(path);
      c.lineWidth = 4;
      c.strokeStyle = ink;
      c.stroke(path);
      c.lineWidth = 1.25;
      c.strokeStyle = light;
      c.stroke(path);
    }
  }
  function custom(c, u, t, p) {
    const g = p.glyph;
    const angle = g.turns * t + (g.radius || g.turns ? p.rand(11) * tau : 0);
    // The full drawing square and its widest outline fit at every orbital angle.
    const scale = (86 - g.radius) / 188;
    for (let i = 0; i < g.copies; i++) {
      c.save();
      c.rotate(angle + (i * tau) / g.copies);
      c.translate(g.radius, 0);
      c.scale(scale, scale);
      c.translate(-127.5, -127.5);
      paintStrokes(c, g.strokes, p.ink, p.light);
      c.restore();
    }
  }
  const painters = { orrery, cinder, glacier, tempest, bloom, rift, custom };
  const sizes = [64, 128, 192, 256],
    counts = [16, 24, 32, 48],
    rates = [8, 12, 16, 24, 30];
  const ownColor = (value, fallback) =>
    typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : fallback;
  function recipe(raw = {}) {
    if (!raw || typeof raw !== "object") raw = {};
    const preset = catalog.find((p) => p.id === raw.spell) || catalog[0];
    const glyph = raw.spell === "custom" ? readGlyph(raw.glyph) : null;
    const seed =
      Number.isInteger(raw.seed) && raw.seed >= 0 && raw.seed <= 999999 ? raw.seed : preset.seed;
    return {
      version: glyph ? 2 : 1,
      spell: glyph ? "custom" : preset.id,
      ...(glyph ? { glyph } : {}),
      seed,
      ink: ownColor(raw.ink, preset.ink),
      light: ownColor(raw.light, preset.light),
      mode: raw.mode === "cast" ? "cast" : "loop",
      size: sizes.includes(raw.size) ? raw.size : 128,
      frames: counts.includes(raw.frames) ? raw.frames : 24,
      fps: rates.includes(raw.fps) ? raw.fps : 16,
    };
  }
  function draw(ctx, raw, phase, size) {
    const p = recipe(raw),
      u = p.mode === "cast" ? Math.min(1, Math.max(0, phase)) : fract(phase);
    if (!Number.isFinite(u) || !(size > 0)) return;
    const envelope = p.mode === "cast" ? Math.min(1, u / 0.18, (1 - u) / 0.32) : 1;
    if (envelope <= 0) return;
    const amplitude = envelope * envelope * (3 - 2 * envelope);
    const scale = (size / 190) * (0.68 + 0.32 * amplitude);
    const rand = (index) => noise(p.seed, index);
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.scale(scale, scale);
    ctx.globalAlpha *= amplitude;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    painters[p.spell](ctx, u, u * tau, { ...p, rand });
    const sparks = p.glyph && !p.glyph.sparks ? 0 : 27;
    for (let i = 0; i < sparks; i++) {
      const life = fract(u + rand(500 + i)),
        angle = rand(540 + i) * tau + 0.13 * sin(life * tau);
      const [x, y] = at(angle, 53 + life * 29 + rand(580 + i) * 3);
      gem(
        ctx,
        x,
        y,
        (i % 6 === 0 ? 3.4 : 1.55) * (0.7 + rand(620 + i)),
        i % 3 ? p.ink : p.light,
        pow(sin(life * Math.PI), 2) * 0.9,
        angle,
      );
    }
    ctx.restore();
  }
  const phaseAt = (p, frame) => frame / (p.mode === "cast" ? p.frames - 1 : p.frames);
  return Object.freeze({
    catalog: Object.freeze(catalog),
    recipe,
    paletteForSeed,
    draw,
    phaseAt,
    paintStrokes,
    glyphLimits,
  });
})();
