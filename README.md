# KEYFORM

### The Anatomy of a Keystroke

> Where mechanics meets computation, and code becomes a medium for expression.

## Overview

**KEYFORM** is an experimental creative coding project that explores the intersection of mechanical engineering, computational geometry, graphics programming, and interactive digital design.

Inspired by the craftsmanship and intricate construction of mechanical keyboards, the project recreates the structural composition of a 75% mechanical keyboard through procedural three-dimensional geometry, hierarchical transformations, and cinematic animation.

Rather than relying on conventional static diagrams, the mechanical keyboard is presented as an interactive digital assembly — transforming its individual components into an immersive educational experience.

The project serves as an exploration of how computational techniques can represent the complexity, precision, and craftsmanship found in everyday mechanical objects.

## Preview

**Live Experience:** [Explore KEYFORM](https://yosores04.github.io/Keyform/)

<!-- Insert project screenshots or animated previews here. -->

## Design Philosophy

KEYFORM is built around three fundamental principles:

- **Mechanics through computation** — Representing mechanical structures through procedural geometry, spatial relationships, and hierarchical transformations.
- **Expression through interaction** — Utilizing real-time rendering, cinematic animation, and interactive exploration as creative mediums.
- **Complexity through clarity** — Making intricate mechanical systems approachable through intentional visualization and structural decomposition.

The visual direction embraces contemporary industrial design, soft blush surfaces, charcoal accents, vibrant mint highlights, and carefully choreographed motion.

## Key Features

The experience includes:

- Procedurally generated 75% mechanical keyboard
- ANSI layout with 81 MX-style switches
- Detailed gasket-mounted aluminium enclosure
- Independently controllable mechanical layers
- Interactive exploded-view visualization
- Reversible assembly and disassembly animations
- Scroll-driven animation sequences
- Cinematic camera choreography
- Individual component inspection
- Interactive mechanical switch visualization
- Illustrated switch actuation and travel
- Interactive camera and orbit controls
- Adaptive rendering quality
- Reduced-motion accessibility support
- Responsive desktop and mobile experience
- Downloadable GLB models
- Procedural Blender asset generation

## Computational Approach

### Procedural Geometry

The keyboard is constructed from a shared geometric specification defining component dimensions, layout, material properties, and structural relationships.

The geometry incorporates:

- Three-dimensional spatial coordinate systems
- Parametric component dimensions
- Reusable geometric structures
- Hierarchical object transformations
- Instanced mechanical components
- Shared material configurations
- Procedural keycap legend textures

These techniques allow the keyboard to retain its mechanical proportions and structural coherence while supporting independent component manipulation.

### Mechanical Assembly

The keyboard's individual components are generated and organized into independently controllable layers before being combined into a complete mechanical assembly.

These include:

- Keycaps
- Mechanical switches
- Stabilizers
- Mounting plate
- Gasket mounting system
- Printed circuit board
- Acoustic foam
- Aluminium enclosure
- Rotary encoder and knob

The model represents a gasket-mounted 75% keyboard with a 329 × 137 mm chassis.

Each structural layer maintains an assembled position and a corresponding exploded offset, allowing the complete keyboard to transition continuously between different assembly configurations.

### Mathematical Animation

Assembly animations are designed around a normalized progress value representing the transition between assembled and exploded configurations.

The transformation of each component can be conceptually represented as:

```text
Pᵢ(t) = Aᵢ + Eᵢ × fᵢ(t)
```

Where:

- `Pᵢ(t)` represents the current component position.
- `Aᵢ` represents the original assembled position.
- `Eᵢ` represents the component's exploded displacement.
- `fᵢ(t)` represents its interpolated animation progress.
- `t` represents the normalized assembly progress.

The animation system incorporates staggered layer movement, non-linear interpolation, scroll damping, and reversible transitions.

A coordinated 2.9-second animation sequence allows the keyboard to separate and reassemble fluidly while maintaining its underlying structural relationships.

### Cinematic Camera Choreography

Camera movements are designed to complement the mechanical structure and guide attention toward individual components.

The camera system incorporates:

- Orthographic projection
- Component-based bounding calculations
- Interpolated camera targets
- Controlled orientation transitions
- Adaptive framing margins
- Interactive orbital movement

Rather than treating camera movement as an independent visual effect, the camera and mechanical assembly operate within a coordinated rendering runtime.

This allows transitions between assembled, exploded, and component inspection perspectives to remain spatially consistent.

### Mechanical Switch Visualization

A dedicated macro model provides a closer examination of the internal construction of a linear mechanical switch.

The model consists of five independently controllable structural groups:

- Upper housing
- Lower housing
- Stem
- Coil spring
- Electrical contacts

The interactive travel demonstration illustrates stem displacement and spring compression across a representative 4 mm stroke, with actuation indicated at approximately 2 mm.

The visualization focuses on explaining the fundamental mechanical behavior of an MX-style linear switch rather than reproducing a complete physical force simulation.

### Procedural Asset Generation

The project incorporates a separate Blender-based asset generation pipeline.

Both the browser renderer and Blender generator utilize a shared mechanical specification, maintaining consistent dimensions, component positioning, and material definitions across different rendering environments.

The asset pipeline produces:

- [`keyform-75.glb`](assets/models/keyform-75.glb) — Complete mechanical keyboard assembly with 13 named layer nodes.
- [`keyform-linear-switch.glb`](assets/models/keyform-linear-switch.glb) — Detailed standalone mechanical switch model.

The exported assets utilize Draco mesh compression and GPU instancing where applicable.

## Rendering Pipeline

```mermaid
flowchart TD
    A[Shared Mechanical Specification] --> B[Procedural Geometry Generation]
    B --> C[Mechanical Components]
    C --> D[Hierarchical Assembly]
    D --> E[Instanced Geometry and Materials]
    D --> F[Component Transformation]
    F --> G[Animation Interpolation]
    G --> H[Camera Choreography]
    E --> I[Unified Rendering Runtime]
    H --> I
    I --> J[Interactive 3D Experience]
    A --> K[Blender Asset Generation]
    K --> L[Optimized GLB Assets]
```

## Technology Stack

| Technology | Purpose |
|---|---|
| Three.js | Three-dimensional rendering and scene management |
| React | Component-based application development |
| React Three Fiber | Declarative Three.js integration |
| Drei | Three-dimensional rendering utilities |
| TypeScript | Type-safe application development |
| WebGL | Hardware-accelerated graphics rendering |
| GSAP | Available for timeline animation |
| Lenis | Available for smooth page scrolling |
| Zustand | Application and interaction state management |
| Blender | Procedural three-dimensional asset generation |
| Python | Automated Blender modeling and export pipeline |
| Draco | Three-dimensional mesh compression |
| Vite | Development environment and production builds |

## Visual Direction

The project's visual identity is inspired by contemporary industrial design and the expressive nature of custom mechanical keyboard aesthetics.

The color composition follows a 60–30–10 design principle.

| Color | Hex |
|---|---|
| Blush Pink | `#E8B8C3` |
| Charcoal Ink | `#292B2D` |
| Fresh Mint | `#22E3A2` |
| Soft Blush | `#F5DBE1` |
| Deep Charcoal | `#17191B` |

The visual composition emphasizes contrast, negative space, mechanical precision, material differentiation, and controlled motion.

The Blush edition combines pink anodized aluminium and sculpted keycaps with charcoal modifiers and selective mint accents, creating a visual contrast between industrial precision and individual expression.

## Performance Considerations

The project prioritizes visual fidelity while maintaining an efficient real-time rendering pipeline.

Optimization strategies include:

- Instanced rendering for repeated mechanical components
- Shared geometry and material resources
- Reduced overview geometry tessellation
- Batched switch submeshes
- Shared keycap legend texture atlas
- Unified on-demand rendering runtime
- Adaptive rendering quality
- Dynamic device pixel ratio
- Selective geometry culling
- Optimized shadow map updates
- Lazy-loaded macro geometry
- Proper GPU resource management

### Rendering Optimization

The refined rendering architecture was evaluated against the original implementation under equivalent software-rendered browser conditions.

| Rendering Metric | Original | Refined | Reduction |
|---|---:|---:|---:|
| Desktop explosion draw calls | 123 | 73 | 40.7% |
| Desktop explosion triangles | 1,216,774 | 316,986 | 73.9% |
| Exploded orbit draw calls | 123 | 50 | 59.3% |
| Exploded orbit triangles | 1,216,774 | 213,298 | 82.5% |
| Desktop explosion texture estimate | 17.56 MiB | 8.69 MiB | 50.5% |

The results demonstrate a substantial reduction in rendering workload while preserving the structural and visual detail of the mechanical assembly.

These measurements were conducted using Chrome with ANGLE SwiftShader. Performance on physical desktop and mobile hardware remains subject to further validation.

For the complete methodology and benchmark results, refer to the [Performance Report](docs/performance.md).

## Getting Started

### Prerequisites

- Node.js 20 or later
- npm
- A modern browser with WebGL support
- Blender 4.5 or later (optional, for asset generation)

### Installation

Clone the repository:

```bash
git clone https://github.com/Yosores04/Keyform.git
```

Navigate to the project directory:

```bash
cd Keyform
```

Install dependencies:

```bash
npm ci
```

Start the development server:

```bash
npm run dev
```

Open the local URL displayed in the terminal.

### Viewer Controls

| Interaction | Control |
|---|---|
| Orbit | Click and drag |
| Zoom | Alt + scroll or pinch |
| Assembly transition | Assembled / Exploded |
| Scroll-driven animation | Enable **Scroll sequence**, then scroll over the viewer or swipe over the model |
| Manual assembly progress | Assembly progress slider |
| Component inspection | Hotspots or component index |
| Switch actuation | Travel slider |
| Rendering quality | Auto / High / Medium / Low |

### Testing

```bash
npm test
```

### Production Build

```bash
npm run build
```

Preview the production build:

```bash
npm run preview
```

### Blender Asset Generation

Generate the mechanical keyboard and switch assets:

```bash
blender --background --factory-startup --python-exit-code 1 --python scripts/blender/generate.py
```

Verify the generated assets:

```bash
blender --background --factory-startup --python-exit-code 1 --python scripts/blender/verify.py
```

For additional configuration and asset generation instructions, refer to the [Development Guide](docs/development.md).

## Project Structure

```text
Keyform/
├── .github/
│   └── workflows/
├── assets/
│   └── models/
├── docs/
│   ├── development.md
│   └── performance.md
├── public/
├── scripts/
│   └── blender/
├── src/
├── tests/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
└── README.md
```

## Development Roadmap

- [x] Procedural mechanical keyboard geometry
- [x] Shared mechanical model specification
- [x] Hierarchical component assembly
- [x] Interactive exploded-view visualization
- [x] Cinematic assembly animations
- [x] Scroll-driven animation sequences
- [x] Interactive camera controls
- [x] Component-specific inspection
- [x] Mechanical switch macro visualization
- [x] Interactive switch actuation
- [x] Procedural Blender asset generation
- [x] Optimized GLB exports
- [x] Adaptive rendering quality
- [x] Rendering performance optimization
- [x] Responsive experience
- [x] Public deployment
- [ ] Physical-device performance validation
- [ ] Interactive keycap profile comparison
- [ ] Mechanical keyboard sound demonstrations
- [ ] Extended mounting system visualization
- [ ] Interactive keyboard configurator

## Project Limitations

KEYFORM is intended as an educational and creative visualization rather than a manufacturing-ready mechanical keyboard design.

Certain internal components, PCB routing, switch contacts, and case hardware are simplified for visualization purposes.

The project does not currently simulate production tolerances, electrical behavior, acoustic propagation, or mechanical force curves.

These limitations allow the experience to prioritize structural understanding, interactive exploration, and real-time visual performance.

## Project Inspiration

Mechanical keyboards are distinguished by their intricate mechanical construction, diverse material compositions, acoustic characteristics, and extensive opportunities for personal customization.

Beyond their conventional functionality, they represent a unique intersection of engineering, craftsmanship, aesthetics, and individual expression.

Their layered structural composition provides an interesting subject for exploring procedural geometry, mathematical animation, and computational aesthetics.

KEYFORM interprets these mechanical characteristics through the language of computation and computer graphics.

## Author

**Joshua James G. Yosores**

Software Developer · Creative Coding Enthusiast

[GitHub](https://github.com/Yosores04)

---

*An exploration of the intricate relationship between mechanics, computation, and creative expression.*
