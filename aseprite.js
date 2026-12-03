// SPDX-License-Identifier: MIT
// A single visible RGBA layer, one full-size cel per frame, and one playback tag.
"use strict";
globalThis.SigilAseprite = (() => {
  function block(size) {
    const data = new Uint8Array(size);
    const view = new DataView(data.buffer);
    return {
      data,
      word: (offset, n) => view.setUint16(offset, n, true),
      dword: (offset, n) => view.setUint32(offset, n, true),
    };
  }
  function chunk(type, ...parts) {
    const header = block(6);
    header.dword(0, 6 + parts.reduce((sum, part) => sum + part.byteLength, 0));
    header.word(4, type);
    return new Blob([header.data, ...parts]);
  }
  function string(value) {
    const bytes = new TextEncoder().encode(value);
    const prefix = block(2);
    prefix.word(0, bytes.length);
    return new Uint8Array([...prefix.data, ...bytes]);
  }
  function layer() {
    const fields = block(16);
    fields.word(0, 3); // Visible and editable.
    fields.data[12] = 255;
    return chunk(0x2004, fields.data, string("Spell"));
  }
  function tag(p, key) {
    const fields = block(27);
    fields.word(0, 1);
    fields.word(12, p.frames - 1);
    fields.word(15, p.mode === "cast" ? 1 : 0);
    return chunk(0x2018, fields.data, string(key));
  }
  async function frame(p, key, index, duration, pixels) {
    const fields = block(20);
    fields.data[6] = 255;
    // A raw cel is also valid on browsers predating Compression Streams.
    const compressed = typeof CompressionStream === "function";
    fields.word(7, compressed ? 2 : 0);
    fields.word(16, p.size);
    fields.word(18, p.size);
    const source = new Blob([pixels]);
    const raster = compressed
      ? new Uint8Array(
          await new Response(
            source.stream().pipeThrough(new CompressionStream("deflate")),
          ).arrayBuffer(),
        )
      : pixels;
    const chunks = index === 0 ? [layer(), tag(p, key)] : [];
    chunks.push(chunk(0x2005, fields.data, raster));
    const header = block(16);
    header.dword(0, 16 + chunks.reduce((sum, c) => sum + c.size, 0));
    header.word(4, 0xf1fa);
    header.word(6, chunks.length);
    header.word(8, duration);
    header.dword(12, chunks.length);
    return new Blob([header.data, ...chunks]);
  }
  async function encode(p, frames) {
    const header = block(128);
    header.dword(0, 128 + frames.reduce((sum, f) => sum + f.size, 0));
    header.word(4, 0xa5e0);
    header.word(6, p.frames);
    header.word(8, p.size);
    header.word(10, p.size);
    header.word(12, 32);
    header.dword(14, 1);
    header.word(18, Math.round(1000 / p.fps));
    header.data[34] = header.data[35] = 1;
    return new Uint8Array(await new Blob([header.data, ...frames]).arrayBuffer());
  }
  return Object.freeze({ frame, encode });
})();
