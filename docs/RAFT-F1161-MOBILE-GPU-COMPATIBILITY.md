# F11.61 Mobile GPU Compatibility

## Purpose
F11.61 adds a conservative graphics budget for touch/coarse-pointer devices. It is aimed at portable WebGL compatibility, including Mali-class mobile GPUs, without relying on a hard-coded vendor or renderer string. It does not claim that a specific phone/GPU has been physically benchmarked.

## Capability probe
`window.RAFT.graphics.gpu()` returns `{ capabilities, budget }` after the renderer has attached. The probe reads:

- `navigator.deviceMemory` and `navigator.hardwareConcurrency` when exposed.
- WebGL 2 feature availability (`texStorage2D` and `createVertexArray`).
- `MAX_TEXTURE_SIZE`, `MAX_RENDERBUFFER_SIZE`, `MAX_TEXTURE_IMAGE_UNITS`, `MAX_COMBINED_TEXTURE_IMAGE_UNITS`, `MAX_VERTEX_TEXTURE_IMAGE_UNITS`, and `MAX_SAMPLES`.
- Fragment `HIGH_FLOAT` precision support.
- Maximum texture anisotropy exposed by the Three.js renderer.

Every read is guarded. Unsupported values remain unknown instead of being guessed. If a mobile browser exposes too little information, the system uses the Balanced fallback.

## Mobile budget matrix

| Tier | Typical evidence | Adaptive floor | Shadow cap | Reflection | Capture interval | PBR texture | Anisotropy cap |
|---|---|---:|---:|---|---:|---:|---:|
| 0 — Conservative | WebGL 1, no fragment highp, very small limits, or very low memory/CPU | 62% DPR | 512 | Off | 6,000 ms | 32² | 1× |
| 1 — Balanced | Unknown/incomplete or modest WebGL limits | 70% DPR | 512 | Low, 320 base / 384 max side | 4,200 ms | 64² | 2× (or reported lower) |
| 2 — Enhanced | WebGL 2, texture ≥8192, renderbuffer ≥4096, 8+ fragment texture units, and supporting memory/CPU | 78% DPR | 1024 | High, 448 base / 512 max side | 3,000 ms | 64² | 2× (or reported lower) |
| 3 — High capability | WebGL 2, texture ≥16384, renderbuffer ≥8192, 16+ fragment texture units, highp, 8+ GB reported memory and 8+ logical cores | 82% DPR | 1024 | High, 512 base / 640 max side | 2,400 ms | 128² | 4× (or reported lower) |

All mobile tiers cap output pixel ratio at no more than the native device DPR. The adaptive floor is a fraction of native DPR and cannot exceed the configured output cap. Tier values are heuristic capability classes, not standardized GPU benchmarks.

## Effective settings
- The selected preset and custom settings remain stored exactly as selected. `applyMobileBudget()` creates a separate effective settings object used by the renderer.
- Mobile motion blur is disabled in every tier.
- Conservative and Balanced tiers disable surface relief; Conservative additionally disables bloom and lens flare.
- The most constrained tier disables planar reflections. The normal water surface shader remains active; this is not a fallback to a blank or unshaded water surface.
- Actual anisotropy is the lesser of the tier cap and the maximum reported by the renderer.
- The graphics UI shows a short protection summary. The full capability envelope is available from `window.RAFT.graphics.gpu()`.

## Manual inspection
After entering a game world, run:

```js
window.RAFT.graphics.gpu()
window.RAFT.graphics.state()
window.RAFT_PERFORMANCE_DIAGNOSTICS.snapshot()
```

Use the reported capability values and the effective `pixelRatio`, shadow quality, and FX values when diagnosing a device. Do not infer the exact GPU from a tier label.

## Validation boundary
Node tests validate the tier rules, safe fallbacks, effective setting caps, and mobile reflection sizing. The local HTTP smoke test verifies module delivery only. No interactive pixel capture, browser GPU timer measurement, physical Mali-G615 FPS/thermal/battery test, or device-specific shader-driver certification was performed for F11.61.
