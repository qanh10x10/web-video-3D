# 雨上がり / Sau cơn mưa

An original, interactive Japanese backstreet after rain. Three.js r183.2 is bundled locally; the scene has no API or network asset dependency.

## Run locally

From the unzipped folder, serve `dist/` over HTTP (opening index.html via file:// will not load ES modules):

```sh
python -m http.server 8080 --directory dist
```

Open http://localhost:8080 in a WebGL 2 browser. On Windows, `py -m http.server 8080 --directory dist` also works if Python is installed. If device performance is limited, choose **Nhẹ** in the display panel.

## Controls

- WASD or Arrow keys to walk; Shift to stride faster.
- Drag to look, or click **Khóa chuột** to enable mouse lock; Escape releases it. On a touchscreen, move with the left stick and drag the view with the other hand.
- P toggles PS2 and HDR; 1/2/3 jump between the start, bend and end of the lane.
- M toggles sound; H toggles interface; ? reopens instructions.
- Settings has a switch for disabling walking camera shake. Sound is off until requested.

## Rendering

PS2 starts first. HDR and PS2 use the same original mesh and material assets. The retro treatment is deliberately lower resolution; it is not a console hardware emulator. This is a real-time raster renderer with approximate indirect illumination, not full dynamic path tracing. Wet-surface reflections come from a separate mirrored scene render, not a photograph of the scene.

## Visual references

The following photos were viewed for visual study only. No photo from them is included in the game or used as a texture.

- [Mejiro after dark](https://yorusannpo.blog.jp/archives/1051237521.html): road curve, patched retaining wall, practical lights and wet reflection.
- [Ōmori residential sunset](https://medium.com/tourist-in-my-own-country/undiscovered-tokyo-9117d21694b3): sky framed by walls, foliage and power lines.
- [Rainy residential Setagaya](https://unsplash.com/photos/rainy-street-in-japan-with-people-walking-Ff59s2pSsNI): building scale, road lettering, drains and frontages.
- [Three.js renderer documentation](https://threejs.org/docs/pages/WebGLRenderer.html). Three.js MIT license is in `dist/vendor/THREE-LICENSE.txt`.

## Validation and fallback

The six included stills were rendered directly from the Three.js scene with an offscreen ANGLE WebGL 2 test context. Both render paths and three viewpoints were checked, including shadow detail and reflections. The cloud Chrome instance could not create a WebGL 2 context, so it was used to verify UI and the still-image fallback only, not walking performance. When WebGL 2 is unavailable, the three viewpoints and PS2/HDR switch remain available as labeled still previews.
