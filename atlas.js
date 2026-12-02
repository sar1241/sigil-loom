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
  function metadata(p, grid, image) {
    const frames = {};
    for (let i = 0; i < p.frames; i++) {
      frames[i] = {
        frame: rect(p, grid, i),
        rotated: false,
        trimmed: false,
        spriteSourceSize: { x: 0, y: 0, w: p.size, h: p.size },
        sourceSize: { w: p.size, h: p.size },
        duration: Math.round(((i + 1) * 1000) / p.fps) - Math.round((i * 1000) / p.fps),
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
  async function build(raw, progress = () => {}) {
    const p = recipe(raw),
      grid = layout(p),
      base = p.spell + "-" + p.seed;
    const image = base + ".png",
      canvas = document.createElement("canvas");
    canvas.width = grid.width;
    canvas.height = grid.height;
    const ctx = canvas.getContext("2d");
    for (let i = 0; i < p.frames; i++) {
      const { x, y } = rect(p, grid, i);
      ctx.save();
      ctx.translate(x, y);
      draw(ctx, p, phaseAt(p, i), p.size);
      ctx.restore();
      if (i % 6 === 5 || i === p.frames - 1) {
        progress(i + 1, p.frames);
        await new Promise((done) => setTimeout(done, 0));
      }
    }
    const png = await new Promise((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error("PNG encoding failed"))),
        "image/png",
      ),
    );
    const encoder = new TextEncoder(),
      json = (data) => encoder.encode(JSON.stringify(data, null, 2) + "\n");
    return {
      name: base + "-" + p.mode + ".zip",
      blob: zip([
        [image, new Uint8Array(await png.arrayBuffer())],
        [base + ".json", json(metadata(p, grid, image))],
        [base + ".tscn", encoder.encode(godotScene(p, grid, image))],
        ["recipe.json", json(p)],
      ]),
    };
  }
  return Object.freeze({ build, layout });
})();
