# Lumen — Spatial Comic Reader & Studio

[Read The Last Signal](https://lumen-spatial-comics.suppletetra16.chatgpt.site/) · [Codex evidence pack](https://lumen-spatial-comics.suppletetra16.chatgpt.site/evidence.html)

What if comics were not just something you read, but a world you could step inside?

Moving a panel can bend the very words a reader is trying to follow. Lumen treats lettering as an independent surface. The five-panel episode uses authored artwork planes. Studio estimates relief from a single flat image and lets the creator protect text.

## Try it in 45 seconds

1. Move over the sunset, then press **M** twice to compare motion off and on.
2. Press **I** to inspect four planes. Press **I** again and use the arrow keys or scroll to follow the radio signal.
3. Open **Studio**. Choose **Pin area** and draw around the white speech balloon. Select **Show depth map**. Move the pop-out slider and return to the artwork.
4. Export settings. Undo the pin, then import the file to restore it. For your own PNG, JPEG or WebP (up to 20 MB), reopen the matching image before import.

## Run locally

From the repository root with Python 3 installed, run

    python3 -m http.server 8000 --directory dist

Open http://localhost:8000/ in a modern browser. Windows users can substitute py for python3. Serve via HTTP to allow canvas image sampling. For mobile sensors use the HTTPS demo, enable tilt while holding still, and grant permission if prompted. Drag sideways if sensors are unavailable. No packages, API keys, server-side inference or login are required.

## Verify

    node --check dist/app.js
    node --check dist/studio.js
    node --test

Use Node 22 or newer. Optional on Linux with Mesa EGL and GLESv2, run `python3 shader_check.py` to compile and link the shader pair. See [AGENTS.md](AGENTS.md) for maintenance instructions. The GitHub Actions workflow checks JavaScript and packages the dist folder.

## How it works

- **dist/app.js** combines pointer, calibrated orientation and scroll. A damped spring bounds elapsed time after a tab resumes. Visible panels move on four separate composited planes. Dialogue uses DOM text. The inspector uses perspective transforms.
- **dist/core.js** contains the pure motion, permission, manifest and depth functions. Studio estimates depth on a 160 × 160 grid from local contrast, color saturation and a center/bottom prior, then smooths it.
- **dist/studio.js** packs depth and a feathered text mask into a texture. The GLSL shader shifts protected areas together and tapers displacement near the edge. A 40 × 40 software tile renderer covers browsers without WebGL.
- **dist/evidence.html** records scope, decisions, tests and limitations. [Test log](dist/test-log.txt) is from local execution.

### Saved format

```json
{"version":1,"source":"signal-sample.webp","depth":0.62,"pop":0.75,"edge":0.45,"pins":[[0.06,0.11,0.33,0.28]]}
```

Each pin is [left, top, width, height] in normalized image coordinates. Up to 24 rectangles. The settings include the source filename, never the image bytes. Matching checks the filename only. Review the filename before sharing.

## Design boundaries

Studio approximates depth. It can misread flat backgrounds and detailed clothing. It cannot reconstruct hidden scenery, and strong displacement can reveal seams, especially on the Canvas path. Use generous pin margins and reduce depth on small lettering. Performance varies by device. Reduced motion disables automatic parallax by default.

Original episode, dialogue and scene layout created for this project. Character, props and environments generated with OpenAI image generation, with the first generated character used for visual continuity. No commercial comic panels or participant data are bundled.
