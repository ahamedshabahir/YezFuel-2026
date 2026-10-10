# OceanX — Atmosphere to Ocean

A cinematic adaptation of https://2025.oceanx.org/ using the original ocean assets, followed by Chapters 1–4.

## Run

```sh
npm ci
npm run dev -- --port 4173
```

Build with `npm run build`. Serve the resulting `dist/` directory on any static host. The local production preview is http://127.0.0.1:4174/.

## Current flow

1. A translucent white loading veil over the text-free view above bright, softly lit clouds. The veil fades through the first 45% of the descent.
2. A continuous camera descent through three sunlit cloud banks. The render loop starts during loading and follows a nominal 3.8-second path, continuing without resetting when ocean assets become ready.
3. The camera settles into the reference's tilted overhead view of the already-positioned boat. The ocean hero remains clear until the user scrolls.
4. Vertical scrolling or dragging moves the cargo ship from the top toward the bottom of the ocean. Chapters 1–4 rise from below, alternating left/right/left/right, with their original headings, articles, maps and films.
5. The timeline stops with Chapter 4 in view. Reverse scrolling returns to the ocean hero, without rewinding the on-load descent.

No hero heading, introduction copy, navbar, Chapters 5–7, share/thank-you ending or partner section is rendered. A small arrow indicates that scrolling is available after arrival; the existing sound control remains.

The opening camera and chapter timeline use separate state. The downward-facing boat begins at the top of its route before rendering. Its vertical position and chapter transforms share one damped scroll progress, while the wake emitter follows the hull. The scene contains no rocks or shoreline effects. Bird flight, moving ocean wisps, the wake and the reference's gentle pointer pivot continue.

## Clouds and preserved rendering

`src/atmosphere.js` places three photographic-style cloud banks at different world-space heights. Their alpha texture was created with the built-in image generation tool; the exact prompt and saved asset path are in `CLOUD-ASSET.json`. Fine sunlit detail and layered parallax replace the previous noisy raymarch. Each bank fades continuously before the camera crosses its plane, avoiding near-plane clipping and texture resets. The same cloud scene renders while assets load and throughout descent; there is no CSS cloud-image swap. Broad skylight, a thin haze and progressively softened close-up edges make the banks brighter and less dense. Original OceanX wisps now respect their texture alpha and source additive blending, removing the exposed compression blocks.

`src/hero-camera.js` uses a single loading/descent clock with a velocity-matched handoff and lands at the source camera configuration: 10° field of view, position (0, 30, 15), local Y offset −0.5 on desktop / −1 on mobile, and the original 35-unit pointer pivot. The user-supplied cargo ship replaces the OceanX vessel. Its embedded materials and texture resolution remain intact; its length is normalized to 1.73 world units, centered in the same vessel frame, with the lower hull submerged 0.09 units. Its scale, waterline and downward heading remain fixed during vertical travel. After arrival, `world-journey.js` adds nine world units of forward camera travel over the four chapters. The vessel receives the same world offset on top of its existing local route, preserving its exact projected framing, scale and top-to-bottom movement. The camera's angle, altitude, field of view, pointer pivot and intro easing are unchanged.

The original water shader files, normal/depth/environment maps, material colors, roughness (0), metalness (0.82), normal scale (0.8), lighting and wave UV scale are preserved. At compilation, `water-flow.js` rotates both layered wave samples and the parallax depth field into the vertical direction while retaining the source normal lighting response. Scroll supplies reversible vertical advection alongside the two continuous wave speeds. The GPU wake remains attached to the hull: its finite simulation window follows the traveled region and the water shader maps stationary world coordinates into that window. The ocean mesh, wave UVs, depth field and materials remain world-based. Directional shadow coverage tracks the journey without changing sunlight direction or shadow resolution. The ocean plane is extended with matching world-space UVs instead of being rescaled during the descent. The fluid uses the source's floating-point targets and 1024-pixel resolution on desktop (512 on small screens), starts from neutral targets and only double-buffers passes that need their previous frame. The source aspect uniform is maintained, though its published force shader does not consume it. The GPU solver retains its bounded timestep; surface travel is derived directly from scroll progress plus ambient time, avoiding frame-rate-dependent drift.

`src/ocean-post.js` uses the original FXAA and final-composite shaders (vignette and subtle static grain). The renderer uses source VSM shadows and up to 2× sampling, with a five-megapixel buffer budget on larger screens, to retain fine water reflections. Atmospheric clouds render after these effects so the ocean vignette does not darken them.

User-supplied cargo GLB with embedded PBR textures; original seagull and buoy GLBs and textures; water normal/depth/environment maps; water/fluid/wing shaders and audio are retained. The original fonts were replaced by the shared client-supplied Switzer WOFF2 on September 27; see `src/styles/fonts.css`. The fluid controller bounds its simulation step and skips zero-duration initialization frames to avoid numerical artifacts on slower frames.

`ASSET-SOURCES.json` records the original asset URLs. The globe's `clouds.glb` is not used. No globe is rendered.

## Accessibility and controls

- Sound is enabled by default. Autoplay is attempted immediately with quiet waves already audible during loading when permitted. If blocked, the control reads “Enable sound”; one click starts playback directly. A scene press, tap or key press also unlocks playback without changing the enabled preference. The control reads “Sound on” only after actual playback starts. Wheel input retries when permitted but does not bypass browser activation rules. The existing sound control mutes everything immediately; an explicit mute preference is retained for that tab, including reloads.
- Escape or the keyboard-focusable skip button skips the descent.
- Reduced-motion preferences skip the descent and disable environmental movement.
- Up/Down arrow keys, native vertical scrolling and vertical mouse/pen dragging move through the chapter timeline after arrival. Touch uses native vertical scrolling.
- Chapter dialogs keep their existing focus handling, Escape close and return-to-timeline control.
- Hidden-tab time does not advance the descent; background audio is muted while hidden.

## Verification

```sh
node --test tests/*.test.js
npm run build
```

See `VERIFICATION.md` for browser checks. The implementation before this refinement is backed up in the workspace at `work/before-continuous-atmosphere-audio/`. This is a local preview and static build, not an external deployment.

Cargo asset attribution is preserved in `public/webgl/models/cargo_ship.LICENSE.txt`. The original OceanX ship files remain available but are no longer loaded.

## Environmental audio and ship horn

Quiet wave and engine loops follow the existing descent and voyage; the drone/music bed is removed. The original ship-engine sprite loops continuously at a .2 idle gain once the ocean is revealed, with a gentle scroll-driven lift capped at .32. It stays audible when scrolling stops, fades in with the existing descent and ducks beneath the horn. A single subdued recorded horn sounds at journey progress 3.2 of 4, as the final chapter begins to enter. `horn-cue.js` uses the same smoothed progress as the vessel and chapters without changing their animation. The horn never repeats when scrolling backward or returning to the cue. Muting stops it immediately; crossing the cue while muted skips it. A blocked or still-loading cue has a bounded six-second window and is discarded if the journey passes it or reverses, preventing a late blast.

`public/audio/ship-horn.mp3` is Felix Blume's CC0 field recording, “Boat Horn.” Only the first 7.2 seconds play, with a short attack, a soft tail and gently reduced ambience beneath it. The source file is unmodified and the credit is in `public/audio/ship-horn.LICENSE.txt`. Background tabs mute audio and cancel any active horn. Loading, autoplay unlock and visibility callbacks always recheck the user's sound preference. A shared pending resume coalesces repeated callbacks while allowing a valid user gesture to retry blocked autoplay. Loop gains are applied when playback starts, avoiding stale per-frame volume queues. Context replacement reconnects the state listener. The application owns gesture activation, with Howler autoUnlock/autoSuspend disabled to prevent competing handlers from starting sound just before the button toggles it off. The optional `?audio-debug` preview exposes a real master-output RMS meter in sound-button data attributes for QA, without changing the interface or audio mix.

## Vertical environment

The rock mesh, geometry loader, texture, placement helper, generated shoreline, diagnostics and disposal references have been removed. The original and derived land GLBs, land texture and shoreline generator are no longer included in the website build. Existing buoys retain their world placement and bobbing. Camera travel, ocean rendering and the cargo-ship route remain unchanged.

The birds use the actual winged `Plano` mesh in `seagull.glb` (the first mesh is a buoy), with the existing wing animation. Three independent world regions cover the hero, middle and final stretch, with two staggered flights per region. After the camera settles, the first waits 3–7 seconds and the second starts eight seconds later, around seven world units above water. A completed pass leaves the frame, followed by a varied 6–12-second interval. This avoids long empty stretches without keeping a bird attached to the view. Direction, speed, height, curve and delay vary between passes. A route is fixed for the duration of its flight and never reads live camera, ship or chapter progress. The user can move past a bird or remain stationary while it crosses; scrolling never triggers or resets a flight. Reduced motion hides and pauses ambient flight.

Twelve sparse cloud banks span the fixed ocean corridor, with only nearby banks appearing in the view. They retain the source soft alpha maps and additive lighting, using a brighter skylight tint, varied height/size and low opacity. Each makes a slow full crossing at 0.13–0.18 world units per second and fades in and out near the edges before being renewed invisibly. Crossing spans are set once for the viewport proportions; no live camera or scroll offsets are applied. A five-second arrival fade introduces this ambient layer after the unchanged cinematic descent. Wind and fades continue without scrolling, freeze under reduced motion, and do not advance in hidden tabs. Both cloud and bird controllers are in `environment-motion.js`. `AmbientClock` supplies uncapped, monotonic real time separately from the journey/physics timestep, including the bird wingbeats. Slow frames do not slow the atmosphere; visibility and reduced-motion changes pause the clock without catching up later. The cloud wind advances about 1.3–1.8 world units over ten idle seconds. The controllers never consume scroll progress, vessel position or camera transforms. Birds keep their world routes and altitude during camera travel; their screen projection naturally changes as the moving camera passes them. Cancelling that perspective change would pin them to the view, so no scroll compensation is applied.
