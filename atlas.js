// SPDX-License-Identifier: MIT
// Build the same tiles the workbench previews. Entries use numeric frame keys
// so Aseprite-compatible consumers can resolve a frame tag by its index.
"use strict";
globalThis.SigilAtlas = (() => {
  const { recipe, draw, phaseAt } = SigilLoom;
  function layout(p) {
    const columns = Math.ceil(Math.sqrt(p.frames));
    return {
      columns,
      rows: Math.ceil(p.frames / columns),
      width: columns * p.size,
      height: Math.ceil(p.frames / columns) * p.size,
    };
  }
  const rect = (p, grid, i) => ({
    x: (i % grid.columns) * p.size,
    y: Math.floor(i / grid.columns) * p.size,
    w: p.size,
    h: p.size,
  });
  const durationMs = (p, i) =>
    Math.round(((i + 1) * 1000) / p.fps) - Math.round((i * 1000) / p.fps);
  function metadata(p, grid, image) {
    const frames = {};
    for (let i = 0; i < p.frames; i++) {
      frames[i] = {
        frame: rect(p, grid, i),
        rotated: false,
        trimmed: false,
        spriteSourceSize: { x: 0, y: 0, w: p.size, h: p.size },
        sourceSize: { w: p.size, h: p.size },
        duration: durationMs(p, i),
      };
    }
    return {
      frames,
      meta: {
        app: "Sigil Loom",
        version: "1",
        image,
        format: "RGBA8888",
        size: { w: grid.width, h: grid.height },
        scale: "1",
        frameTags: [{ name: p.spell, from: 0, to: p.frames - 1, direction: "forward" }],
      },
    };
  }
  function godotScene(p, grid, image) {
    const lines = [
      "[gd_scene load_steps=" + (p.frames + 3) + " format=3]",
      "",
      '[ext_resource type="Texture2D" path="' + image + '" id="1_sheet"]',
      "",
    ];
    const frames = [];
    for (let i = 0; i < p.frames; i++) {
      const { x, y, w, h } = rect(p, grid, i),
        id = "Atlas_" + i;
      lines.push(
        '[sub_resource type="AtlasTexture" id="' + id + '"]',
        'atlas = ExtResource("1_sheet")',
        "region = Rect2(" + [x, y, w, h].join(", ") + ")",
        "filter_clip = true",
        "",
      );
      frames.push('{"duration": 1.0, "texture": SubResource("' + id + '")}');
    }
    lines.push(
      '[sub_resource type="SpriteFrames" id="Frames"]',
      "animations = [{",
      '"frames": [' + frames.join(",\n") + "],",
      '"loop": ' + (p.mode === "loop") + ",",
      '"name": &"' + p.spell + '",',
      '"speed": ' + p.fps + ".0",
      "}]",
      "",
      '[node name="Spell" type="AnimatedSprite2D"]',
      'sprite_frames = SubResource("Frames")',
      'animation = &"' + p.spell + '"',
      'autoplay = "' + p.spell + '"',
      "",
    );
    return lines.join("\n");
  }
  const crcTable = Uint32Array.from({ length: 256 }, (_, i) => {
    let n = i;
    for (let b = 0; b < 8; b++) n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0);
    return n >>> 0;
  });
  function crc32(bytes) {
    let sum = 0xffffffff;
    for (const b of bytes) sum = crcTable[(sum ^ b) & 255] ^ (sum >>> 8);
    return (sum ^ 0xffffffff) >>> 0;
  }
  // ZIP stored entries, little-endian, UTF-8 names. A fixed DOS date keeps
  // archives reproducible. PNG data is already compressed by its encoder.
  function zip(entries) {
    const files = [],
      directory = [],
      encoder = new TextEncoder();
    let offset = 0,
      centralSize = 0;
    for (const [name, bytes] of entries) {
      const filename = encoder.encode(name),
        crc = crc32(bytes);
      const local = new Uint8Array(30 + filename.length),
        lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true);
      lv.setUint16(12, 33, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, bytes.length, true);
      lv.setUint32(22, bytes.length, true);
      lv.setUint16(26, filename.length, true);
      local.set(filename, 30);
      const central = new Uint8Array(46 + filename.length),
        cv = new DataView(central.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      central.set(local.subarray(4, 28), 6);
      cv.setUint32(42, offset, true);
      central.set(filename, 46);
      files.push(local, bytes);
      directory.push(central);
      offset += local.length + bytes.length;
      centralSize += central.length;
    }
    const footer = new Uint8Array(22),
      fv = new DataView(footer.buffer);
    fv.setUint32(0, 0x06054b50, true);
    fv.setUint16(8, entries.length, true);
    fv.setUint16(10, entries.length, true);
    fv.setUint32(12, centralSize, true);
    fv.setUint32(16, offset, true);
    return new Blob([...files, ...directory, footer], { type: "application/zip" });
  }
  async function pngBytes(canvas) {
    const blob = await new Promise((resolve, reject) =>
      canvas.toBlob(
        (value) => (value ? resolve(value) : reject(new Error("PNG encoding failed"))),
        "image/png",
      ),
    );
    return new Uint8Array(await blob.arrayBuffer());
  }
  function phaserAnimation(p, key) {
    return {
      anims: [
        {
          key,
          type: "frame",
          frameRate: p.fps,
          repeat: p.mode === "loop" ? -1 : 0,
          frames: Array.from({ length: p.frames }, (_, i) => ({ key, frame: String(i) })),
        },
      ],
    };
  }
  function assetBase(p) {
    if (p.spell !== "custom") return p.spell + "-" + p.seed;
    const bytes = new TextEncoder().encode(JSON.stringify(p));
    return "glyph-" + crc32(bytes).toString(16).padStart(8, "0") + "-" + p.seed;
  }
  async function build(raw, progress = () => {}, target = "all") {
    if (!["all", "sheet", "unity", "phaser", "godot", "sequence"].includes(target))
      throw new RangeError("Unknown export format");
    const p = recipe(raw),
      grid = layout(p),
      base = assetBase(p);
    const key = base + "-" + p.mode,
      image = base + ".png";
    const want = (format) => target === "all" || target === format;
    const entries = [],
      aseFrames = [];
    const encoder = new TextEncoder(),
      json = (value) => encoder.encode(JSON.stringify(value, null, 2) + "\n");
    const tile = document.createElement("canvas");
    tile.width = tile.height = p.size;
    const ctx = tile.getContext("2d", { willReadFrequently: true });
    const sheet = document.createElement("canvas");
    const needsSheet = want("sheet") || want("phaser") || want("godot");
    if (needsSheet) {
      sheet.width = grid.width;
      sheet.height = grid.height;
    }
    const sheetCtx = needsSheet ? sheet.getContext("2d") : null;
    for (let i = 0; i < p.frames; i++) {
      ctx.clearRect(0, 0, p.size, p.size);
      draw(ctx, p, phaseAt(p, i), p.size);
      const { x, y } = rect(p, grid, i);
      if (sheetCtx) sheetCtx.drawImage(tile, x, y);
      if (want("unity")) {
        const pixels = ctx.getImageData(0, 0, p.size, p.size).data;
        aseFrames.push(await SigilAseprite.frame(p, key, i, durationMs(p, i), pixels));
      }
      if (want("sequence"))
        entries.push([
          "frames/" + key + "-" + String(i).padStart(3, "0") + ".png",
          await pngBytes(tile),
        ]);
      if (i % 6 === 5 || i === p.frames - 1) {
        progress(i + 1, p.frames);
        await new Promise((done) => setTimeout(done, 0));
      }
    }
    if (needsSheet) entries.push([image, await pngBytes(sheet)]);
    if (want("sheet") || want("phaser"))
      entries.push([base + ".json", json(metadata(p, grid, image))]);
    if (want("phaser")) entries.push([key + ".phaser.json", json(phaserAnimation(p, key))]);
    if (want("godot")) entries.push([base + ".tscn", encoder.encode(godotScene(p, grid, image))]);
    if (want("unity")) entries.push([key + ".aseprite", await SigilAseprite.encode(p, aseFrames)]);
    entries.push(["recipe.json", json(p)]);
    return { name: key + (target === "all" ? "" : "-" + target) + ".zip", blob: zip(entries) };
  }
  return Object.freeze({ build, layout, assetBase });
})();
