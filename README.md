# Lumen — Spatial Comic Reader & Studio

[Read The Last Signal](https://lumen-spatial-comics.suppletetra16.chatgpt.site/) · [Codex evidence pack](https://lumen-spatial-comics.suppletetra16.chatgpt.site/evidence.html)

What if comics were not just something you read, but a world you could step inside?

Moving a panel can bend the very words a reader is trying to follow. Lumen treats lettering as an independent surface. The five-panel episode uses authored artwork planes. Studio estimates relief from a single flat image and lets the creator protect text.

## Try it in 45 seconds

1. Move over the sunset, then press **M** twice to compare motion off and on.
2. Press **I** to inspect four planes. Press **I** again and use the arrow keys or scroll to follow the radio signal.
3. Open **Studio**. Choose **Pin bubble** and draw around the white speech balloon. Select **Show Depth Map**, then return to the artwork. Change Subject depth, inspect layers and choose **View in Main Reader**.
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

## Studio workflow

- **Instant Local** accepts up to 10 flat images. Each becomes one panel. A local estimate appears first. A dedicated worker tries Depth Anything V2 Small q8 with Transformers.js and WASM. It fetches runtime assets from jsDelivr and model assets from Hugging Face. Image data stays on your device. If the request fails or exceeds 22 seconds per job, the local estimate remains usable.
- **Layer Stack** accepts 2–4 images for one panel. For two images use background and subject. For three use background, midground and subject. A fourth image supplies dialogue. Upper layers should have transparent areas. Use matching dimensions and adjust the assignments in Layer order.
- **Pop-out box** raises a soft foreground region. **Pin bubble** overrides it with a rigid dialogue cutout. Disable auto bubbles to correct false detections. Undo removes the most recent box.
- **View in Main Reader** mounts the same scene objects as a strip. Open Depth controls to edit the panel closest to the viewport center. The Last Signal button restores the original episode.
- **Export reader HTML** embeds all rendered planes and a copy of the renderer. Open the resulting file locally for offline playback. It includes the artwork. **Export .spatial.json** saves only the selected scene's settings, filenames, order and normalized boxes. Import after reopening the same sources. Version 1 settings are also accepted. Reloading clears unsaved panels.

## Engineering notes

The shared engine in dist/engine.js uses damped springs, pointer or relative orientation, and scroll position. Default strength is 0.040 UV, with an 8% total travel difference between the far and dialogue planes at full deflection from center. Separate canvas planes work without WebGL. On supported devices the first four auto panels also get a 10-step clamped parallax occlusion shader over the combined artwork. No speech pixels are passed to the displacement shader.

dist/planes.js filters model depth or estimates depth from border color frequency, center weight and vertical position. The smooth path preserves one continuous art surface. It uses directional fill only under isolated dialogue, with per-bubble travel limits. A CPU displacement renderer supports browsers without WebGL. Fine hair, large occlusions and unoutlined text can leave artifacts. The fill approximates hidden content. A box includes background inside its rectangle. Use Layer Stack for precise authored silhouettes. Input images are downsampled to at most 1,400 pixels on the long side, or 900 in longer strips.

Run browser checks by serving the repository root with Python on localhost and opening /browser-check.html. The page uses only bundled art and tests actual upload handlers with File objects, a three-plane smooth inspector and four-plane stacks, animation, the inspector, reader transfer and a portable HTML replay. Keep the tab visible. The Actions workflow runs Node tests. Physical sensor behavior and frame rate vary by device.

Original episode, dialogue and composition created for this project. OpenAI image generation produced the illustrations. No commercial comic panels, credentials or participant data are included.

## Optional Pro AI layers

Use Node 22.13+ and run `npm run dev` at the repository root. Open http://127.0.0.1:4173. The Python static server supports the free experience only. Choose **Try Sample Panel** for the original pre-separated scene. It demonstrates the renderer without a fal request. It was assembled from episode art and is not a fal result.

For a paid run, choose Pro AI Layers and select one panel. Studio checks for near-black screenshot borders, crops and encodes a JPEG locally. Confirming separation sends it through /api/decompose to [fal](https://fal.ai/models/google/nano-banana-3/layer-decomposition/api). Without a sponsored key, enter a personal fal key only on a trusted deployment. The tab uses sessionStorage and passes it through the proxy for authentication. Use Forget key afterwards. Provider output URLs can expire. Export HTML to keep a portable copy. Inspect edges and lettering before sharing. AI can change details.

For Vercel import the repository with the Other preset, install dependencies and use dist for static output. The Node function uses @fal-ai/client. For sponsorship configure FAL_KEY, UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN as private server variables. The Worker version uses D1 binding DB or the same Redis configuration. With durable storage, the proxy reserves at most 3 attempts per IP and 15 total each UTC day, including failed attempts. Missing client IPs share one bucket. Sponsored requests fail closed without working storage. Personal keys on installations without storage are billed directly without this cap. Set a provider spending limit separately. Pricing varies and a timeout may still incur charges. Avoid request header and body logging.

Proxy tests use simulated provider responses and local SQLite. Live billing, external PNG delivery and the Vercel deployment require independent verification.

## Groq Vision semantic depth

In Instant Local, upload a panel and click Groq Vision. Confirm to send a cropped JPEG of at most 1024 pixels on its longest side through /api/analyze-panel. Leave the key empty to stay local. The server uses GROQ_API_KEY or a user-supplied session key. Use a fresh key on a trusted deployment and choose Forget key when done. The same daily limits and server storage requirements apply to both cloud routes. Provider charges can apply. No cloud request happens on upload.

The [Groq vision model](https://console.groq.com/docs/vision) qwen/qwen3.8-27b returns regions and a floor gradient in JSON. The proxy validates boxes and clamps numeric ranges. dist/smooth.js blends rounded subject volumes with separable blur. Show Depth Map reveals the field. Inspect layers separates artwork, depth and lettering. Bounding boxes approximate silhouettes and can include scenery. Use Pop-out box or Pin bubble to adjust a panel. HTML export includes the resulting map. Settings JSON alone cannot reproduce a cloud result. No keys are exported. Integration tests simulate both network failure and a successful model response.
