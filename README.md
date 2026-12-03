# Sigil Loom

Make animated 2D spell effects in your browser. Pick a spell, tune its colors and seed, then export transparent frames for your game. The workbench runs offline and uses the browser's Canvas 2D API.

**[Open the spell workbench](https://sar1241.github.io/sigil-loom/)**

## Draw your own spell

[Open the drawing editor](https://sar1241.github.io/sigil-loom/#draw) or choose **Draw a spell** in the library. Sketch with a mouse, finger or pen. **Brush** draws open lines, and **Filled shape** closes the outline when you lift the pointer.

Choose **Try a crescent** to put three moons in orbit. Change the copy count, radius and direction, then choose **Use spell**. In the workbench, **Remix** changes the starting angle and sparks. All engine export formats also work with your drawings.

**Use spell** saves the drawing to **Your drawings** in this browser. Refresh the page or close and reopen the tab to pick up where you left off. **Edit drawing** reopens the strokes. Changes to the selected drawing’s seed, colors and animation settings save automatically. **Delete** removes its saved copy. Choose **Undo** before leaving the page to put it back.

Drawings stay on your device. Use **Save recipe** for a backup, to share a drawing, or to move it to another browser. Clearing this site's data or ending a private browsing session can erase the local copies. **Open recipe** restores the editable strokes and settings from the JSON file. Recipes from the original six presets still open.

## Make your first spell

1. Open the workbench, or download the repository, extract it, and open `index.html` in your browser.
2. Pick a spell and choose **Remix** to try another seed. Enable **Remix colors too** to generate a matching Primary and Accent pair with each seed change. Enter a previous seed with this option on to recover its generated colors. Turn it off to keep your palette while you explore other seeds.
3. Select **Loop** for a continuous effect or **One-shot** for a cast that starts and ends on a transparent frame. Scrub the timeline to inspect the motion.
4. Choose your frame count, frame rate and tile size. Select a format under **Export for** and click **Export spell**. Every ZIP includes a `recipe.json` you can reopen with **Open recipe**.

## Bring it into your game

| Target | How to use the export |
| --- | --- |
| Unity | Install **2D Aseprite Importer** in Package Manager and copy the `.aseprite` file into `Assets`. Select **Animated Sprite** import mode with **Animation Clips** and **Model Prefab** enabled. Drag the prefab into your scene. |
| Phaser 3 | In `preload()`, load the PNG and atlas JSON with `this.load.atlas()`, then load the `.phaser.json` with `this.load.animation()`. Open **Field guide** in the workbench for the exact keys and loader calls for your current spell. |
| Godot 4 | Keep the PNG beside its `.tscn` in the project. Drag the scene into a 2D level to play its `AnimatedSprite2D`. |
| Unreal Paper 2D and other image-sequence tools | Export **PNG sequence**. Import the numbered images in filename order and set the frame rate from `recipe.json`. In Paper 2D, create sprites from the textures and assemble them into a Flipbook. |
| Custom renderer | Export **Universal sprite sheet**. The atlas JSON gives each frame's top-left pixel coordinates, dimensions and duration in milliseconds. Frames run left to right, then top to bottom. |

## Draw a spell directly

Copy `spells.js` beside an HTML file with the following code to animate a Wisp Bloom. The final two arguments to `draw` are the phase in turns and the tile size in pixels. Advancing the phase by one completes a cycle.

```html
<canvas id="spell" width="192" height="192"></canvas>
<script src="spells.js"></script>
<script>
  const canvas = document.getElementById("spell");
  const ctx = canvas.getContext("2d");
  const bloom = SigilLoom.recipe({ spell: "bloom", seed: 1502, ink: "#66e5b4" });

  function paint(time) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    SigilLoom.draw(ctx, bloom, time / 2000, canvas.width);
    requestAnimationFrame(paint);
  }
  requestAnimationFrame(paint);
</script>
```

Available spell IDs are `orrery`, `cinder`, `glacier`, `tempest`, `bloom` and `rift`. Use `SigilLoom.catalog` to read their display names and default palettes.

## License

Sigil Loom is MIT-licensed. You can use the generated spell artwork in personal and commercial projects. [MIT license](LICENSE)
