// SPDX-License-Identifier: MIT
"use strict";
(() => {
  const { catalog, recipe, draw, phaseAt } = SigilLoom;
  const $ = (id) => document.getElementById(id);
  const preview = $("preview"),
    ctx = preview.getContext("2d");
  let p = recipe(),
    frame = 0,
    playing = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  let previous = 0,
    elapsed = 0,
    pending = 0;
  let selectedDrawing = null,
    editingDrawing = null;
  const currentPreset = () =>
    p.glyph
      ? {
          name: p.glyph.name,
          school: "Hand-drawn",
          note:
            p.glyph.strokes.length +
            (p.glyph.strokes.length === 1 ? " stroke · " : " strokes · ") +
            p.glyph.copies +
            " " +
            (p.glyph.copies === 1 ? "copy" : "copies"),
        }
      : catalog.find((item) => item.id === p.spell);
  const film = [],
    library = [];
  function thumbnail(canvas, settings, phase) {
    const brush = canvas.getContext("2d");
    brush.clearRect(0, 0, canvas.width, canvas.height);
    draw(brush, settings, phase, canvas.width);
  }
  function tile(size) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    canvas.setAttribute("aria-hidden", "true");
    return canvas;
  }
  function presetSettings(preset) {
    return recipe({
      ...p,
      spell: preset.id,
      seed: preset.seed,
      ink: preset.ink,
      light: preset.light,
    });
  }
  for (const preset of catalog) {
    const button = document.createElement("button"),
      image = tile(110);
    const text = document.createElement("span"),
      name = document.createElement("strong"),
      school = document.createElement("small");
    name.textContent = preset.name;
    school.textContent = preset.school;
    text.append(name, school);
    button.append(image, text);
    button.className = "spell";
    button.type = "button";
    button.dataset.id = preset.id;
    button.addEventListener("click", () => {
      if (p.spell === preset.id) return;
      selectRecipe(presetSettings(preset));
    });
    thumbnail(image, recipe({ spell: preset.id }), 0.17);
    $("library").append(button);
    library.push(button);
  }
  const drawings = [];
  const removedDrawings = [];
  const drawingPrefix = "sigil-loom.drawings.v1.";
  const selectionKey = "sigil-loom.selection.v1";
  let storage;
  function storageNotice(message = "") {
    const note = $("drawing-storage");
    note.textContent =
      message ||
      (drawings.some((entry) => entry.unsaved)
        ? "Some drawings could not be saved in this browser. Select each one and use Save recipe to keep a copy."
        : "");
    note.hidden = !note.textContent;
  }
  function saveDrawing(entry) {
    try {
      storage.setItem(entry.key, JSON.stringify(entry.settings));
      entry.stored = true;
      entry.unsaved = false;
    } catch {
      entry.unsaved = true;
    }
    storageNotice();
  }
  function selectRecipe(settings, entry = null, remember = true) {
    p = settings;
    selectedDrawing = entry;
    if (remember) {
      try {
        storage?.setItem(selectionKey, entry?.key || settings.spell);
      } catch {
        // The selection is optional. Each drawing has its own storage record.
      }
    }
    restart();
    sync();
  }
  function refreshRemoval() {
    const last = removedDrawings.at(-1);
    $("drawing-library").hidden = !drawings.length && !last;
    $("deleted-drawing").hidden = !last;
    $("deleted-message").textContent = last
      ? "Deleted “" + last.entry.settings.glyph.name + "”."
      : "";
  }
  function removeDrawing(entry) {
    const wasSelected = selectedDrawing === entry;
    if (entry.stored) {
      try {
        storage.removeItem(entry.key);
      } catch {
        storageNotice("This browser could not delete the saved drawing. Please try again.");
        return;
      }
    }
    removedDrawings.push({ entry, wasSelected });
    detachDrawing(entry, true);
    $("restore-drawing").focus();
  }
  function detachDrawing(entry, remember) {
    const index = drawings.indexOf(entry);
    drawings.splice(index, 1);
    entry.row.remove();
    if (editingDrawing === entry) editingDrawing = null;
    if (selectedDrawing === entry) {
      const neighbor = drawings[index] || drawings[index - 1];
      selectRecipe(neighbor?.settings || presetSettings(catalog[0]), neighbor || null, remember);
    }
    refreshRemoval();
    storageNotice();
  }
  $("restore-drawing").addEventListener("click", () => {
    const action = removedDrawings.pop();
    if (!action) return;
    const { entry, wasSelected } = action;
    insertDrawing(entry);
    entry.stored = false;
    saveDrawing(entry);
    if (wasSelected) selectRecipe(entry.settings, entry);
    else entry.button.setAttribute("aria-pressed", "false");
    refreshRemoval();
    entry.button.focus();
  });
  function insertDrawing(entry) {
    const after = drawings.findIndex((other) => other.key > entry.key);
    $("drawings").insertBefore(entry.row, drawings[after]?.row || null);
    if (after < 0) drawings.push(entry);
    else drawings.splice(after, 0, entry);
    $("drawing-library").hidden = false;
  }
  function makeDrawing(key, settings) {
    const button = document.createElement("button"),
      image = tile(110),
      label = document.createElement("strong");
    button.type = "button";
    button.className = "spell";
    button.append(image, label);
    const row = document.createElement("div"),
      remove = document.createElement("button");
    row.className = "drawing-row";
    remove.type = "button";
    remove.className = "remove-drawing";
    remove.textContent = "Delete";
    row.append(button, remove);
    const entry = {
      key,
      row,
      button,
      remove,
      image,
      label,
      settings,
      stored: false,
      unsaved: false,
    };
    remove.addEventListener("click", () => removeDrawing(entry));
    insertDrawing(entry);
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => selectRecipe(entry.settings, entry));
    return entry;
  }
  function updateDrawing(entry, settings) {
    entry.settings = settings;
    entry.label.textContent = settings.glyph.name;
    entry.remove.setAttribute("aria-label", "Delete " + settings.glyph.name);
    thumbnail(entry.image, settings, 0.28);
  }
  function newDrawingKey() {
    const time = Date.now().toString(36).padStart(10, "0");
    const suffix = crypto.getRandomValues(new Uint32Array(2)).join("-");
    return drawingPrefix + time + "-" + suffix;
  }
  function useDrawing(next, existing) {
    const entry = existing || makeDrawing(newDrawingKey(), next);
    updateDrawing(entry, next);
    saveDrawing(entry);
    selectRecipe(next, entry);
  }
  const openDrawing = SigilDrawingEditor((next) => useDrawing(next, editingDrawing));
  $("drawing-editor").addEventListener("close", () => {
    if (location.hash === "#draw")
      history.replaceState(history.state, "", location.href.split("#")[0]);
  });
  function newDrawing() {
    editingDrawing = null;
    openDrawing(recipe({ ...p, spell: "orrery" }));
  }
  $("new-drawing").addEventListener("click", newDrawing);
  $("edit-drawing").addEventListener("click", () => {
    editingDrawing = selectedDrawing;
    openDrawing(p);
  });
  for (let i = 0; i < 8; i++) {
    const button = document.createElement("button"),
      image = tile(90);
    button.append(image);
    button.type = "button";
    button.addEventListener("click", () => seek(sample(i)));
    $("film").append(button);
    film.push({ button, image });
  }
  function sample(i) {
    return Math.round((i * (p.frames - 1)) / (film.length - 1));
  }
  function showFrame() {
    ctx.clearRect(0, 0, preview.width, preview.height);
    draw(ctx, p, phaseAt(p, frame), preview.width);
    $("scrub").value = frame;
    const number = String(frame + 1).padStart(2, "0");
    $("frame-count").textContent = number + " / " + p.frames;
    $("scrub").setAttribute("aria-valuetext", "Frame " + (frame + 1) + " of " + p.frames);
    film.forEach(({ button }, i) =>
      button.setAttribute("aria-current", String(frame === sample(i))),
    );
  }
  function playbackState() {
    $("play").setAttribute("aria-label", playing ? "Pause playback" : "Play animation");
    $("play-icon").textContent = playing ? "Ⅱ" : "▶";
  }
  function queue() {
    if (playing && !document.hidden && !pending) pending = requestAnimationFrame(tick);
  }
  function tick(now) {
    pending = 0;
    if (!playing || document.hidden) return;
    if (previous) elapsed += now - previous;
    previous = now;
    const steps = Math.floor((elapsed * p.fps) / 1000);
    if (steps) {
      elapsed -= (steps * 1000) / p.fps;
      if (p.mode === "cast" && frame + steps >= p.frames - 1) {
        frame = p.frames - 1;
        playing = false;
        playbackState();
      } else frame = (frame + steps) % p.frames;
      showFrame();
    }
    queue();
  }
  function restart() {
    previous = elapsed = 0;
    frame = p.mode === "cast" && !playing ? Math.floor(p.frames / 2) : 0;
  }
  function seek(to) {
    playing = false;
    frame = to;
    previous = elapsed = 0;
    playbackState();
    showFrame();
  }
  function toggle() {
    if (!playing && p.mode === "cast" && frame === p.frames - 1) {
      frame = 0;
      showFrame();
    }
    playing = !playing;
    previous = elapsed = 0;
    playbackState();
    queue();
  }
  function sync() {
    const preset = currentPreset();
    $("school").textContent = preset.school;
    $("spell-name").textContent = preset.name;
    $("note").textContent = preset.note;
    $("edit-drawing").hidden = !p.glyph;
    for (const entry of drawings)
      entry.button.setAttribute("aria-pressed", String(entry === selectedDrawing));
    preview.setAttribute("aria-label", preset.name + " animated effect");
    for (const key of ["ink", "light", "seed", "size", "frames", "fps"]) $(key).value = p[key];
    for (const mode of ["loop", "cast"])
      $(mode).setAttribute("aria-pressed", String(mode === p.mode));
    $("scrub").max = p.frames - 1;
    $("preview-mode").textContent = p.mode === "loop" ? "Loop" : "One-shot";
    $("preview-size").textContent = p.size + " px tile";
    const grid = SigilAtlas.layout(p);
    const seconds = Number((p.frames / p.fps).toFixed(2));
    const target = $("target").value;
    const tileOnly = target === "sequence" || target === "unity";
    $("export-info").textContent =
      (tileOnly
        ? p.size + " × " + p.size + " px frames"
        : grid.width + " × " + grid.height + " px sheet") +
      " · " +
      seconds +
      " s";
    const hints = {
      all: "Sheet, Unity animation, Phaser data, Godot scene and numbered PNGs.",
      sheet: "Transparent PNG sheet and JSON frame rectangles.",
      unity: "One tagged .aseprite file for Unity’s 2D Aseprite Importer.",
      phaser: "Texture atlas and playback JSON. The field guide includes the loader calls.",
      godot: "An AnimatedSprite2D scene with its sheet texture.",
      sequence: "One transparent PNG per frame, numbered in playback order.",
    };
    $("format-hint").textContent = hints[target];
    const base = SigilAtlas.assetBase(p),
      key = base + "-" + p.mode;
    $("phaser-example").textContent = [
      "// preload()",
      'this.load.atlas("' + key + '",',
      '  "' + base + '.png", "' + base + '.json");',
      'this.load.animation("' + key + '-data",',
      '  "' + key + '.phaser.json");',
      "",
      "// create()",
      'this.add.sprite(160, 120, "' + key + '", "0")',
      '  .play("' + key + '");',
    ].join("\n");
    library.forEach((button) =>
      button.setAttribute("aria-pressed", String(button.dataset.id === p.spell)),
    );
    film.forEach(({ button, image }, i) => {
      const f = sample(i);
      button.setAttribute("aria-label", "Jump to frame " + (f + 1));
      button.title = "Frame " + (f + 1);
      thumbnail(image, p, phaseAt(p, f));
    });
    showFrame();
    playbackState();
    queue();
  }
  function edit(change) {
    $("status").textContent = "";
    const oldFrame = frame,
      oldCount = p.frames;
    p = recipe({ ...p, ...change });
    if (selectedDrawing) {
      updateDrawing(selectedDrawing, p);
      saveDrawing(selectedDrawing);
    }
    frame = Math.round((oldFrame * (p.frames - 1)) / (oldCount - 1));
    if (change.mode) restart();
    if (change.fps) previous = elapsed = 0;
    sync();
  }
  for (const key of ["size", "frames", "fps"])
    $(key).addEventListener("change", () => edit({ [key]: Number($(key).value) }));
  $("target").addEventListener("change", () => {
    $("status").textContent = "";
    sync();
  });
  for (const key of ["ink", "light"])
    $(key).addEventListener("input", () => edit({ [key]: $(key).value }));
  for (const mode of ["loop", "cast"]) $(mode).addEventListener("click", () => edit({ mode }));
  function changeSeed(seed) {
    const palette = $("remix-colors").checked ? SigilLoom.paletteForSeed(seed) : {};
    edit({ seed, ...palette });
  }
  $("seed").addEventListener("change", () => {
    const value = $("seed").valueAsNumber;
    if (Number.isFinite(value)) changeSeed(Math.max(0, Math.min(999999, Math.round(value))));
    else $("seed").value = p.seed;
  });
  $("remix").addEventListener("click", () => {
    const offset = 1 + (crypto.getRandomValues(new Uint32Array(1))[0] % 999999);
    changeSeed((p.seed + offset) % 1000000);
  });
  $("play").addEventListener("click", toggle);
  $("scrub").addEventListener("input", () => seek(Number($("scrub").value)));
  for (const button of document.querySelectorAll("button[data-surface]")) {
    button.addEventListener("click", () => {
      $("stage").dataset.surface = button.dataset.surface;
      for (const item of button.parentElement.children)
        item.setAttribute("aria-pressed", String(item === button));
    });
  }
  document.addEventListener("visibilitychange", () => {
    previous = elapsed = 0;
    queue();
  });
  document.addEventListener("keydown", (event) => {
    if (
      event.code === "Space" &&
      !event.repeat &&
      !$("guide").open &&
      !$("drawing-editor").open &&
      !event.target.closest("input,select,textarea,button,[contenteditable=true]")
    ) {
      event.preventDefault();
      toggle();
    }
  });
  $("guide-open").addEventListener("click", () => $("guide").showModal());
  $("guide-close").addEventListener("click", () => $("guide").close());
  $("load").addEventListener("click", () => $("import").click());
  function parseRecipe(json) {
    if (json.length > 1024 * 1024) throw new Error("size");
    const raw = JSON.parse(json);
    const custom = raw?.spell === "custom";
    if (
      !raw ||
      (custom
        ? raw.version !== 2
        : raw.version !== 1 || !catalog.some((item) => item.id === raw.spell))
    )
      throw new Error("format");
    const cleaned = recipe(raw);
    for (const key of Object.keys(cleaned))
      if (key !== "glyph" && raw[key] !== cleaned[key]) throw new Error("field");
    return cleaned;
  }
  $("import").addEventListener("change", async () => {
    const [file] = $("import").files;
    if (!file) return;
    try {
      if (file.size > 1024 * 1024) throw new Error("size");
      const cleaned = parseRecipe(await file.text());
      if (cleaned.glyph) useDrawing(cleaned, null);
      else selectRecipe(cleaned);
      $("status").textContent = "Recipe loaded.";
    } catch {
      $("status").textContent = "Choose a valid Sigil Loom recipe.";
    } finally {
      $("import").value = "";
    }
  });
  function saveFile(blob, name) {
    const url = URL.createObjectURL(blob),
      link = document.createElement("a");
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  $("save-recipe").addEventListener("click", () => {
    const bytes = JSON.stringify(p, null, 2) + "\n";
    saveFile(
      new Blob([bytes], { type: "application/json" }),
      SigilAtlas.assetBase(p) + "-" + p.mode + ".recipe.json",
    );
    $("status").textContent = "Recipe saved.";
  });
  $("download").addEventListener("click", async () => {
    const button = $("download"),
      snapshot = { ...p };
    button.disabled = true;
    try {
      const { name, blob } = await SigilAtlas.build(
        snapshot,
        (n, total) => {
          $("status").textContent = "Rendering " + n + " / " + total;
        },
        $("target").value,
      );
      saveFile(blob, name);
      $("status").textContent = "Exported " + name;
    } catch {
      $("status").textContent = "Export failed. Try a smaller tile size.";
    } finally {
      button.disabled = false;
    }
  });
  function resize() {
    const css = Math.min(preview.clientWidth, preview.clientHeight);
    const pixels = Math.min(1024, Math.max(1, Math.round(css * (devicePixelRatio || 1))));
    if (preview.width !== pixels) {
      preview.width = preview.height = pixels;
      showFrame();
    }
  }
  function loadDrawing(key) {
    const entry = drawings.find((item) => item.key === key);
    const json = storage.getItem(key);
    if (json === null) {
      if (entry?.stored) detachDrawing(entry, false);
      return;
    }
    let settings;
    try {
      settings = parseRecipe(json);
      if (!settings.glyph) return;
    } catch {
      // A damaged record should not hide the other drawings.
      return;
    }
    const restored = entry || makeDrawing(key, settings);
    updateDrawing(restored, settings);
    restored.stored = true;
    restored.unsaved = false;
    const deleted = removedDrawings.findIndex((action) => action.entry.key === key);
    if (deleted >= 0) {
      removedDrawings.splice(deleted, 1);
      refreshRemoval();
    }
    if (selectedDrawing === restored) selectRecipe(settings, restored, false);
  }
  try {
    storage = window.localStorage;
    const keys = Object.keys(storage)
      .filter((key) => key.startsWith(drawingPrefix))
      .sort();
    for (const key of keys) loadDrawing(key);
    const last = storage.getItem(selectionKey);
    selectedDrawing = drawings.find((entry) => entry.key === last) || null;
    if (selectedDrawing) p = selectedDrawing.settings;
    else if (catalog.some((preset) => preset.id === last)) p = recipe({ spell: last });
    window.addEventListener("storage", (event) => {
      if (event.storageArea !== storage) return;
      if (event.key === null) {
        for (const entry of [...drawings]) loadDrawing(entry.key);
      } else if (event.key.startsWith(drawingPrefix)) loadDrawing(event.key);
    });
  } catch {
    storageNotice("Browser storage is unavailable. Use Save recipe to keep a drawing.");
  }
  new ResizeObserver(resize).observe(preview);
  sync();
  if (location.hash === "#draw") newDrawing();
})();
