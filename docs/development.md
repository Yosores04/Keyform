# Development and asset pipeline

KEYFORM is an interactive study of a 75% mechanical keyboard. The model has 81 MX-style switches, an ANSI layout with a dedicated navigation column, a rotary encoder, and a 329 × 137 mm gasket-mounted aluminium chassis. The Blush finish pairs pink anodized metal and keycaps with charcoal modifiers and mint accents.

## Run locally

```sh
npm ci
npm run dev
npm test
npm run build
```

The viewer opens on the assembled keyboard. Drag to orbit, or drag sideways on a touchscreen. Pinch or use **Alt + scroll** to zoom. Ordinary wheel gestures scroll the page. Use **Assembled** and **Exploded** to play the transition, or enable **Scroll sequence** and scroll in either direction to scrub it. The numbered hotspots, component picker, and index open the same inspection views. The keycap inspection can zoom in on the F key.

**Switch** opens the macro model. In **Travel**, the slider moves the stem and compresses the coil through an illustrated 4 mm stroke, with actuation indicated from 2 mm. Those two values are representative of a linear MX2A Red. [CHERRY MX2A Red specification](https://www.cherry.de/en-us/product/mx2a-red)

**Quality** defaults to Auto. Manual High, Medium, and Low settings are available in the viewer. Reduced-motion preferences remove transition easing and orbit inertia. The static technical drawing appears when the browser cannot render WebGL.

## Motion and rendering

- [`motion.ts`](../src/viewer/motion.ts) defines the 2.9-second button transition, scroll damping, and each layer’s stagger window. The controller evaluates absolute positions from the assembly coordinates and exploded offsets in [`spec.json`](../src/model/spec.json). Reversal starts from the current progress. ScrollTrigger supplies the same controller with a normalized target from the optional scroll sequence.
- [`framing.ts`](../src/viewer/framing.ts) specifies camera headings and framing margins. The rig projects component bounds onto the orthographic camera and blends target, orientation, and scale. It yields to pointer gestures. The macro return pulls back before revealing the full keyboard.
- [`runtime.ts`](../src/viewer/runtime.ts) coordinates the model, camera, input, and quality in one on-demand render loop. The shadow map refreshes when casters move or quality changes. Orbit reuses the map. [`quality.ts`](../src/viewer/quality.ts) defines hysteresis, shadow resolutions, and pixel-density caps.
- The browser uses procedural geometry with lower tessellation and fewer draw calls for repeated overview parts. Small enclosed details are culled in overview when appropriate. Inspection restores the relevant groups, and the detailed switch is constructed on first use. Keycap legends share an atlas. The downloadable GLBs still carry the full indexed assembly and macro meshes.

See the [rendering audit and matched browser measurements](performance.md) for details.

## Generate Blender assets

With Blender 4.5+ on `PATH`, run from the project root:

```sh
blender --background --factory-startup --python-exit-code 1 --python scripts/blender/generate.py
blender --background --factory-startup --python-exit-code 1 --python scripts/blender/verify.py
```

Add options after Blender’s `--` separator. For example, `-- --asset switch --out ./assets/models --blend` regenerates the switch and saves an editable `.blend` alongside the GLB. Run with `-- --font C:/Windows/Fonts/arial.ttf` to reproduce the supplied keyboard’s legend font. Without that option, the generator uses Blender’s built-in typeface. Use `--raw` to export without Draco for tools that lack its decoder. Repeated objects still use the GPU instancing extension in the keyboard GLB.

| Asset | Contents |
| --- | --- |
| [keyform-75.glb](../assets/models/keyform-75.glb) | The assembled board with 13 named layer nodes, mesh legends, sculpted cap shells and sockets, and instanced repeated parts |
| [keyform-linear-switch.glb](../assets/models/keyform-linear-switch.glb) | The standalone macro switch with lower housing, contacts, coil spring, upper housing, and stem as five controllable groups |

Both generators read [`src/model/spec.json`](../src/model/spec.json) for the layout, materials, dimensions, and layer heights. The browser works in millimeters. Blender maps those coordinates to its Z-up scene and exports Y-up glTF in meters. The assembly origin is centered in plan at the base of the bottom case. The macro origin is centered at the underside of the switch housing, with the PCB locating post extending below it. Layer nodes keep their assembled Y transforms and the keyboard exports each layer’s offset as `explode_mm`. The GLBs use `KHR_draco_mesh_compression`. Readers rendering the keyboard also need `EXT_mesh_gpu_instancing` to display every repeated part.

## Scope and limitations

- The models show how the assembly fits together. PCB routing, switch contacts, and case hardware are simplified. The model omits the connector cutout, production tolerances, and force-curve simulation.
- The switch demonstration shows illustrated travel. Profile and sound comparisons and the full configurator remain outside this refinement.
- Native scrolling drives the optional ScrollTrigger study. Lenis remains installed for future sections that need it. The pinned study adds space only while enabled.
- Physical-device performance remains unmeasured. The audit uses Chrome’s software renderer to compare the two builds under the same conditions.
