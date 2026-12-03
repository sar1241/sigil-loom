// SPDX-License-Identifier: MIT
"use strict";
globalThis.SigilDrawingEditor = function (apply) {
  const $ = (id) => document.getElementById(id);
  const dialog = $("drawing-editor"),
    pad = $("pad"),
    motion = $("motion");
  const ink = pad.getContext("2d"),
    preview = motion.getContext("2d");
  const { glyphLimits, recipe, draw, phaseAt, paintStrokes } = SigilLoom;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let settings,
    strokes = [],
    undo = [],
    redo = [],
    active = null;
  let dirty = true,
    playingRecipe = null,
    lastFrame = -1,
    start = 0,
    raf = 0;
  for (let i = 1; i <= glyphLimits.copies; i++) $("copies").add(new Option(String(i), String(i)));

  function glyph(paths) {
    return {
      name: $("glyph-name").value.trim() || "My spell",
      copies: Number($("copies").value),
      radius: Number($("radius").value),
      turns: Number($("turns").value),
      sparks: $("sparks").checked,
      strokes: paths,
    };
  }
  function controls() {
    $("undo-stroke").disabled = !!active || !undo.length;
    $("redo-stroke").disabled = !!active || !redo.length;
    $("clear-strokes").disabled = !!active || !strokes.length;
    $("apply-drawing").disabled = !!active || !strokes.length;
    $("crescent").disabled = !!active;
    $("radius-value").value = $("radius").value;
    $("pad-hint").hidden = !!(strokes.length || active);
    dirty = true;
  }
  function update(next) {
    undo.push(strokes);
    if (undo.length > glyphLimits.strokes * 2) undo.shift();
    redo = [];
    strokes = next;
    controls();
  }
  function render(now) {
    if (!dialog.open) return;
    if (dirty) {
      const paths = active ? [...strokes, active.stroke] : strokes;
      ink.setTransform(1, 0, 0, 1, 0, 0);
      ink.clearRect(0, 0, pad.width, pad.height);
      ink.setTransform(pad.width / 256, 0, 0, pad.height / 256, 0, 0);
      paintStrokes(ink, paths, settings.ink, settings.light);
      playingRecipe = paths.length
        ? recipe({ ...settings, spell: "custom", glyph: glyph(paths) })
        : null;
      dirty = false;
      lastFrame = -1;
    }
    const frame = reduced.matches
      ? Math.floor(settings.frames / 3)
      : Math.floor(((now - start) * settings.fps) / 1000) % settings.frames;
    if (frame !== lastFrame) {
      preview.clearRect(0, 0, motion.width, motion.height);
      if (playingRecipe) draw(preview, playingRecipe, phaseAt(playingRecipe, frame), motion.width);
      lastFrame = frame;
    }
    raf = requestAnimationFrame(render);
  }
  function addPoint(event) {
    const bounds = pad.getBoundingClientRect();
    const pixel = (n) => Math.min(255, Math.max(0, Math.round(n * 255)));
    const pt = [
      pixel((event.clientX - bounds.left) / bounds.width),
      pixel((event.clientY - bounds.top) / bounds.height),
    ];
    const pts = active.stroke.points,
      tail = pts.at(-1);
    if (tail && Math.hypot(pt[0] - tail[0], pt[1] - tail[1]) < 1.8) return;
    // Keep both ends of a long gesture while reducing older samples.
    if (pts.length === glyphLimits.points)
      active.stroke.points = pts.filter((_, i) => i % 2 === 0 || i === pts.length - 1);
    active.stroke.points.push(pt);
    dirty = true;
  }
  pad.addEventListener("pointerdown", (event) => {
    if (active || event.button !== 0) return;
    if (strokes.length >= glyphLimits.strokes) {
      $("edit-message").textContent = "Drawing is full. Undo a stroke to add another.";
      return;
    }
    $("edit-message").textContent = "";
    active = { id: event.pointerId, stroke: { kind: $("pen").value, points: [] } };
    pad.setPointerCapture(event.pointerId);
    addPoint(event);
    controls();
  });
  pad.addEventListener("pointermove", (event) => {
    if (active?.id !== event.pointerId) return;
    const samples = event.getCoalescedEvents?.() || [];
    for (const item of samples) addPoint(item);
    addPoint(event);
  });
  pad.addEventListener("pointerup", (event) => {
    if (active?.id !== event.pointerId) return;
    addPoint(event);
    const { stroke } = active;
    active = null;
    update([...strokes, stroke]);
  });
  function cancelStroke(event) {
    if (active?.id === event.pointerId) {
      active = null;
      controls();
    }
  }
  pad.addEventListener("pointercancel", cancelStroke);
  pad.addEventListener("lostpointercapture", cancelStroke);
  $("undo-stroke").addEventListener("click", () => {
    if (undo.length) {
      redo.push(strokes);
      strokes = undo.pop();
      controls();
    }
  });
  $("redo-stroke").addEventListener("click", () => {
    if (redo.length) {
      undo.push(strokes);
      strokes = redo.pop();
      controls();
    }
  });
  $("clear-strokes").addEventListener("click", () => update([]));
  $("crescent").addEventListener("click", () => {
    const points = [];
    function curve(a, b, c, d) {
      for (let i = 0; i <= 36; i++) {
        const t = i / 36,
          s = 1 - t;
        points.push(
          a.map((v, j) =>
            Math.round(
              s * s * s * v + 3 * s * s * t * b[j] + 3 * s * t * t * c[j] + t * t * t * d[j],
            ),
          ),
        );
      }
    }
    curve([174, 28], [18, 36], [15, 220], [177, 227]);
    curve([177, 227], [86, 172], [82, 90], [174, 28]);
    if (!strokes.length && $("glyph-name").value === "My spell")
      $("glyph-name").value = "Orbiting crescents";
    $("copies").value = "3";
    $("radius").value = "40";
    $("turns").value = "1";
    update([{ kind: "fill", points }]);
  });
  for (const id of ["glyph-name", "copies", "radius", "turns", "sparks"])
    $(id).addEventListener("input", controls);
  $("editor-cancel").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    if (!dialog.open) {
      cancelAnimationFrame(raf);
      active = null;
      playingRecipe = null;
    }
  });
  $("apply-drawing").addEventListener("click", () => {
    if (!strokes.length) return;
    const result = recipe({ ...settings, spell: "custom", glyph: glyph(strokes) });
    dialog.close();
    apply(result);
  });
  return function open(source) {
    settings = source;
    const g = source.glyph;
    strokes = g?.strokes || [];
    undo = strokes.map((_, i) => strokes.slice(0, i));
    redo = [];
    active = null;
    $("editor-title").textContent = g ? "Edit drawing" : "Draw a spell";
    $("glyph-name").value = g?.name || "My spell";
    $("copies").value = g?.copies ?? 3;
    $("radius").value = g?.radius ?? 40;
    $("turns").value = g?.turns ?? 1;
    $("sparks").checked = g?.sparks ?? true;
    $("pen").value = "line";
    $("edit-message").textContent = "";
    controls();
    start = performance.now();
    dialog.showModal();
    cancelAnimationFrame(raf);
    render(start);
  };
};
