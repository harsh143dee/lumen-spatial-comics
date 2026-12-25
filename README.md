# Lumen — Spatial Authoring Engine & Interactive Reader for Manhwa

[Open Engine](https://lumen-spatial-comics.suppletetra16.chatgpt.site/) · [Codex evidence pack](https://lumen-spatial-comics.suppletetra16.chatgpt.site/evidence)

Turn layered or flat manhwa panels into interactive 3D episodes, then publish and read them in a continuous vertical scroll.

Lumen gives manhwa designers a place to set motion, protect lettering and check the whole chapter before sharing. Export aligned transparent PNGs from Clip Studio Paint or Photoshop, or start from a flattened panel. The same spring camera and dialogue renderer drive the workbench, published chapters and portable playback.

## Try the designer workflow in a minute

Select an example panel in Engine. The Last Signal, Neon Run, The Last Grove, Cloud Post and Hour Thirteen have distinct artwork, dialogue and editable layers. My layers returns to your latest imported stack during this session.

1. Start with **Pro Layer Import**. Move over Mira, hide FX and choose **Dramatic Pop-Out**. Toggle **Safe zones** and **Inspect layers**. Choose **+ Add Panel to Episode**.
2. Select **Legacy Panel Converter**. Use the flattened sample or upload several images. Inspect **Show Depth Map** and add one panel or the whole strip.
3. Open **Episode builder**, reorder the panels with the arrows and enter a title. Select **Publish & Open in Reader**.
4. Scroll through both panels. Try **3D X-Ray** and **Focus Read Mode**. Refresh, choose **Reader** and reopen the title under **Uploaded Episodes**. Switch back to the five-panel original, *The Last Signal*.
5. Export **.lumen.json** from the builder before leaving your draft to share the episode. In another browser choose **Reader → Import .lumen.json**.

## What publishing does

Adding a panel captures its current raster layers, depth, visibility and motion settings. The draft lives in memory. Publishing creates an edition on this browser and origin. Clearing site data removes the library. Each edition has a new ID, so repeating a title keeps both copies. Delete an edition in Reader. No public upload occurs on publish.

Codex implemented the v1 schema and atomic IndexedDB catalog and episode transactions in [episodes.js](dist/episodes.js), the publish and import UI in [workbench.js](dist/workbench.js), and the shared camera, dialogue clamping and renderer in [engine.js](dist/engine.js). Imports validate PNG dimensions, counts, motion ranges and schema version before decoding. Limits include 50 panels, 96 million raster pixels and a 180 MiB file cap. Device storage and memory can impose smaller limits. Export a backup before clearing browser data.

**Copy Embed Snippet** copies a self-contained sandboxed iframe for the queued episode. The snippet includes the art and can be large. For React, use [LumenEmbed.jsx](LumenEmbed.jsx) with trusted reader HTML as the html prop. The single-panel .spatial.json settings file and portable reader HTML remain available in the controls.

## Browser integration tests

Serve the repository root with `python3 -m http.server 8000` and open /episode-check.html and /browser-check.html separately. Keep each tab visible until DONE. The first uses local PNG uploads, publishes a mixed chapter, reloads the app frame, verifies IndexedDB, restores the featured episode and reimports the file. The second checks the local converter, simulated Groq, stacks, portable playback and manual edits. The browser used Canvas fallback in this run. Hardware WebGL, physical tilt and a sustained 60 FPS target require device testing.


## Run locally

From the repository root with Python 3 installed, run

    python3 -m http.server 8000 --directory dist

Open http://localhost:8000/ in a modern browser. Windows users can substitute py for python3. Serve via HTTP to allow canvas image sampling. For mobile sensors use the HTTPS demo, enable tilt while holding still, and grant permission if prompted. Drag sideways if sensors are unavailable. No packages, API keys, server-side inference or login are required.

## Verify

    node --check dist/app.js
    node --check dist/studio.js
    node --test

Use Node 22 or newer. Optional on Linux with Mesa EGL and GLESv2, run `python3 shader_check.py` to compile and link the shader pair. See [AGENTS.md](AGENTS.md) for maintenance instructions. The GitHub Actions workflow checks JavaScript and packages the dist folder.

## Engine workflow

- **Legacy Panel Converter** accepts up to 10 flat images. Each becomes one panel. A local estimate appears first. A dedicated worker tries Depth Anything V2 Small q8 with Transformers.js and WASM. It fetches runtime assets from jsDelivr and model assets from Hugging Face. Image data stays on your device. If the request fails or exceeds 22 seconds per job, the local estimate remains usable.
- **Pro Layer Import** accepts 2–5 images for one panel. For two images use background and subject. For three use background, midground and subject. Four images put dialogue last. With five, the fourth carries FX and the fifth carries dialogue. Upper layers should have transparent areas. Use matching dimensions and adjust the assignments in Layer order.
- **Pop-out box** raises a soft foreground region. **Pin bubble** overrides it with a rigid dialogue cutout. Disable auto bubbles to correct false detections. Undo removes the most recent box.
- **Preview in Reader** mounts the same scene objects as a strip. Open Depth controls to edit the panel closest to the viewport center. The Last Signal button restores the original episode.
- **Export reader HTML** embeds all rendered planes and a copy of the renderer. Open the resulting file locally for offline playback. It includes the artwork. **Export .spatial.json** saves only the selected scene's settings, filenames, order and normalized boxes. Import after reopening the same sources. Version 1 settings are also accepted. Reloading clears unsaved panels.

## Engineering notes

The shared engine in dist/engine.js uses damped springs, pointer or relative orientation, and scroll position. Default strength is 0.040 UV, with an 8% total travel difference between the far and dialogue planes at full deflection from center. Separate canvas planes work without WebGL. On supported devices the first four auto panels also get a 10-step clamped parallax occlusion shader over the combined artwork. No speech pixels are passed to the displacement shader.

dist/planes.js filters model depth or estimates depth from border color frequency, center weight and vertical position. The smooth path preserves one continuous art surface. It uses directional fill only under isolated dialogue, with per-bubble travel limits. A CPU displacement renderer supports browsers without WebGL. Fine hair, large occlusions and unoutlined text can leave artifacts. The fill approximates hidden content. A box includes background inside its rectangle. Use Pro Layer Import for precise authored silhouettes. Input images are downsampled to at most 1,400 pixels on the long side, or 900 in longer strips.

Run browser checks by serving the repository root with Python on localhost and opening /browser-check.html. The page uses only bundled art and tests actual upload handlers with File objects, a three-plane smooth inspector and five-plane stacks, animation, the inspector, reader transfer and a portable HTML replay. Keep the tab visible. The Actions workflow runs Node tests. Physical sensor behavior and frame rate vary by device.

Original episode, dialogue and composition created for this project. OpenAI image generation produced the illustrations. No commercial comic panels, credentials or participant data are included.

## Optional Pro AI layers

Use Node 22.13+ and run `npm run dev` at the repository root. Open http://127.0.0.1:4173. The Python static server supports the free experience only. Choose **Try Sample Panel** for the original pre-separated scene. It demonstrates the renderer without a fal request. It was assembled from episode art and is not a fal result.

For a paid run, choose Legacy Panel Converter → AI layers · fal.ai and select one panel. Engine checks for near-black screenshot borders, crops and encodes a JPEG locally. Confirming separation sends it through /api/decompose to [fal](https://fal.ai/models/google/nano-banana-3/layer-decomposition/api). Without a sponsored key, enter a personal fal key only on a trusted deployment. The tab uses sessionStorage and passes it through the proxy for authentication. Use Forget key afterwards. Provider output URLs can expire. Export HTML to keep a portable copy. Inspect edges and lettering before sharing. AI can change details.

For Vercel import the repository with the Other preset, install dependencies and use dist for static output. The Node function uses @fal-ai/client. For sponsorship configure FAL_KEY, UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN as private server variables. The Worker version uses D1 binding DB or the same Redis configuration. With durable storage, the proxy reserves at most 3 attempts per IP and 15 total each UTC day, including failed attempts. Missing client IPs share one bucket. Sponsored requests fail closed without working storage. Personal keys on installations without storage are billed directly without this cap. Set a provider spending limit separately. Pricing varies and a timeout may still incur charges. Avoid request header and body logging.

Proxy tests use simulated provider responses and local SQLite. Live billing, external PNG delivery and the Vercel deployment require independent verification.

## Groq Vision semantic depth

In Legacy Panel Converter, upload a panel and click Groq Vision. Confirm to send a cropped JPEG of at most 1024 pixels on its longest side through /api/analyze-panel. Leave the key empty to stay local. The server uses GROQ_API_KEY or a user-supplied session key. Use a fresh key on a trusted deployment and choose Forget key when done. The same daily limits and server storage requirements apply to both cloud routes. Provider charges can apply. No cloud request happens on upload.

The [Groq vision model](https://console.groq.com/docs/vision) qwen/qwen3.8-27b returns regions and a floor gradient in JSON. The proxy validates boxes and clamps numeric ranges. dist/smooth.js blends rounded subject volumes with separable blur. Show Depth Map reveals the field. Inspect layers separates artwork, depth and lettering. Bounding boxes approximate silhouettes and can include scenery. Use Pop-out box or Pin bubble to adjust a panel. HTML export includes the resulting map. Settings JSON alone cannot reproduce a cloud result. No keys are exported. Integration tests simulate both network failure and a successful model response.

## Importing a PDF chapter

Choose **Import PDF** in Engine or Reader. Select up to ten consecutive pages from an unlocked PDF up to 150 MB. Each page becomes one spatial panel. Use Engine to adjust panels and add batches to an episode before publishing. Reader opens the selection as a preview. The PDF stays on your device.

The bundled PDF.js 5.4.624 modules load on demand (see dist/pdfjs-license.txt). To test in a browser, serve the repository root over HTTP and open /pdf-check.html. It generates a two-page PDF and checks both views, page order, batch addition and range selection.
