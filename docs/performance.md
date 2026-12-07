# KEYFORM rendering audit

## Baseline findings

The original viewer generated the keyboard in Three.js, instanced repeated meshes, and drew the legends from one canvas atlas. It rendered on demand when still. Keyboard layers independently damped toward their targets, a camera callback recentered OrbitControls, and a separate callback animated the macro switch. OrbitControls also updated during the camera callback’s scripted moves. No continuous idle render was observed in the baseline sample.

The switch housings alone submitted 313,308 triangles in the color pass. Stems added 87,156 and keycaps added 129,640, including their sockets. Most of these meshes also cast shadows. The shadow pass ran during orbit and the PCSS filter sampled it per pixel. The browser rebuilt macro geometry when re-entering the switch tab. The two cap socket batches also duplicated geometry. The GLBs were already Draco-compressed and the browser generated the live scene independently of them.

## Changes

- The assembly, camera, and macro now share one on-demand runtime. Zustand publishes user intent. Continuously animated values stay out of React state. The 2.9-second assembly timing, stagger windows, camera presets, and quality thresholds live in the viewer modules named in the README.
- Repeated switch submeshes are combined by material and remain instanced. The keyboard uses lower tessellation at overview distances and skips enclosed geometry in the assembled view. Low quality skips the smallest switch details in the exploded overview. Inspecting the relevant part restores them. The single keycap and standalone macro use detailed geometry.
- Orbit reuses the directional shadow map. Assembly motion, macro actuation, and tier changes invalidate it. The new filter uses the renderer’s PCF implementation. Small fasteners, contacts, and gaskets stay out of the shadow pass. A compact atlas preserves all distinct legends.
- Auto starts at Medium. Sustained slow frames lower quality, a longer run of fast frames raises it, and a cooldown prevents oscillation. The tier caps pixel density at 0.85, 1.20, or 1.65 and uses a 512, 1024, or 1536-pixel shadow map. Manual modes bypass automatic changes.
- The macro is loaded on first request and reused while the viewer is mounted. Geometry, instances, materials, textures, and input listeners are cleaned up with their owners. The procedural legend atlas needs no separate texture request. The GLB pipeline retains Draco and GPU instancing where applicable.

## Measurement method

Both production builds were served locally and run in the same headless Chrome configuration with ANGLE SwiftShader and a device scale factor of 1. The desktop viewport was 1440 × 960. The narrow viewport was 390 × 844. The runs used the same button sequence and mouse gesture with no other benchmark running concurrently. Auto quality was enabled on the refined build.

The probe counted WebGL triangle submissions including instancing, shadows, and any other active pass. Draw counts are from the last sampled frame in each action. Frame time and FPS derive from intervals between frames that submitted geometry, including browser and software renderer overhead. P95 uses the nearest-rank sample. The probes ignore idle time between actions. Texture memory is an estimate from WebGL texture allocations and excludes driver overhead, vertex buffers, and the default framebuffer. Loading is measured from navigation to first model draw submission. Transfer size is the sum of encoded response bodies requested at that point.

## Matched results

| Viewport and action | Draw calls | Triangles | Mean frame interval | P95 frame interval | Effective FPS | Texture estimate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1440 × 960, explosion | 123 → 73 | 1,216,774 → 316,986 | 1,988.9 → 772.9 ms | 3,150.0 → 2,700.1 ms | 0.5 → 1.3 | 17.56 → 8.69 MiB |
| 1440 × 960, exploded orbit | 123 → 50 | 1,216,774 → 213,298 | 991.7 → 641.7 ms | 2,483.3 → 850.0 ms | 1.0 → 1.6 | 17.56 → 5.69 MiB |
| 390 × 844, explosion | 123 → 71 | 1,216,774 → 278,754 | 1,811.1 → 426.9 ms | 3,483.3 → 2,366.8 ms | 0.6 → 2.3 | 10.81 → 5.69 MiB |
| 390 × 844, exploded orbit | 123 → 50 | 1,216,774 → 213,298 | 871.2 → 305.6 ms | 2,266.7 → 416.7 ms | 1.1 → 3.3 | 10.81 → 5.69 MiB |

The desktop explosion submitted 74% fewer triangles. The settled scene submitted zero frames over the 450 ms idle sample in both builds and at both sizes. Each action sampled 4–14 rendered frames, so a single stall can dominate P95. The frame rates above are software-rendered results. The 60 FPS desktop and 30 FPS mobile targets still need dedicated measurements on physical devices.

| Load and asset size | Original | Refined |
| --- | ---: | ---: |
| First model submission, 1440 × 960 | 2,055 ms | 1,898 ms |
| First model submission, 390 × 844 | 681 ms | 685 ms |
| Encoded initial resource bytes, either viewport | 448,330 | 453,204 |
| Keyboard GLB | 334,640 B | 334,636 B |
| Macro switch GLB | 41,696 B | 41,696 B |

Initial transfer increased by about 4.9 kB. The measured build loaded the original scroll sequence and the macro chunk on first use. The downloadable GLBs are outside the initial resource measurement. Vite reported a size warning for the lazy 3D bundle, which was about 271 kB gzipped in this run.
