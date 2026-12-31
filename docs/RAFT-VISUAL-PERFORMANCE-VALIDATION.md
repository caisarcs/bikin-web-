# F11.59 Runtime Performance Diagnostics

## Browser console API

After the Raft page has authenticated and loaded the game modules, run:

```js
RAFT_PERFORMANCE_DIAGNOSTICS.snapshot()
```

The result is a snapshot of recent rendered frames. It includes:

- `fps`: average rendered FPS derived from the interval between frames admitted by the graphics gate.
- `frameIntervalMs`: rolling average, median (`p50`), 95th percentile (`p95`), maximum, and latest frame interval.
- `cpuFrameMs`: JavaScript time spent executing the instrumented frame callback.
- `renderCpuMs`: time spent submitting the scene through `renderer.render()` on the CPU. This is not GPU completion time.
- `gpuMs`: asynchronous GPU elapsed-time samples, only when WebGL2 exposes `EXT_disjoint_timer_query_webgl2` and a query becomes available.
- `drawCalls`, `triangles`, `points`, and `lines`: rolling renderer.info counters for the most recently completed render calls.
- `renderer`: current geometry, texture, and shader-program counts.
- `stages`: CPU timings for simulation, tree LOD/animation, shadows, and graphics update.
- `context`: current quality tier, coarse-device flag, render distance, and latest tree/chunk culling diagnostics.
- `budgetStatus`: a conservative CPU/GPU budget indication after sufficient samples are collected.

The latest automatically published snapshot is also available as:

```js
RAFT_PERF_STATS
```

Reset the rolling sample window with:

```js
RAFT_PERFORMANCE_DIAGNOSTICS.reset()
```

Check whether asynchronous GPU timing is supported:

```js
RAFT_PERFORMANCE_DIAGNOSTICS.gpuTimerAvailable
```

## Interpretation

1. Capture a snapshot after the world has settled, not during initial shader/asset warmup.
2. Compare the same island, camera direction, graphics preset, render distance, and weather state across runs.
3. Use `cpuFrameMs.p95` and stage timings to identify expensive JavaScript work.
4. Use `renderCpuMs` together with draw-call/triangle counts to understand submission pressure.
5. Use `gpuMs.p95` only when `gpuTimerAvailable` is true and at least 10 GPU samples exist. Timer queries may be unavailable or disjoint on some mobile drivers.
6. Do not interpret draw calls as FPS, and do not interpret CPU submission time as GPU execution time.
7. Compare physical device FPS, thermal state, and battery separately; this module does not estimate them.

The module is observational. It does not automatically change graphics settings or gameplay state based on measurements.
