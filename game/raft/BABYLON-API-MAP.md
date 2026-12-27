# Peta Konversi API Three.js → Babylon.js

Dokumen ini memetakan penggunaan renderer produksi pada F11.17 untuk menghindari penggantian API secara membabi buta.

## Inventaris saat F11.17

Audit statis `game/raft/js/raft.js` menghasilkan **548 referensi `T.*` dari 54 jenis API**. Penggunaan paling banyak:

| API lama | Jumlah | Tujuan Babylon.js |
|---|---:|---|
| `Mesh` | 109 | `BABYLON.Mesh` + `VertexData` / `MeshBuilder` |
| `Group` | 100 | `BABYLON.TransformNode` sebagai parent transform |
| `MeshStandardMaterial` | 80 | `BABYLON.PBRMaterial` |
| `CylinderGeometry` | 47 | `MeshBuilder.CreateCylinder` |
| `SphereGeometry` | 27 | `MeshBuilder.CreateSphere` |
| `TorusGeometry` | 16 | `MeshBuilder.CreateTorus` |
| `BoxGeometry` | 15 | `MeshBuilder.CreateBox` |
| `ConeGeometry` | 15 | `MeshBuilder.CreateCylinder` dengan diameter atas nol |
| `Color` | 15 | `BABYLON.Color3` |
| `CatmullRomCurve3` + `TubeGeometry` | 16 | `Curve3.CreateCatmullRomSpline` + `MeshBuilder.CreateTube` |
| `BufferGeometry` + `BufferAttribute` | 11 | `VertexData`, `VertexBuffer`, dan dynamic vertex update |
| `ShaderMaterial` | 1 | `BABYLON.ShaderMaterial` atau Node Material; shader perlu port manual |
| `WebGLRenderer` | 1 | `BABYLON.Engine` + `Scene.render()` |

Jenis lain yang tetap perlu dikerjakan: `PerspectiveCamera`, `Scene`, `FogExp2`, `PlaneGeometry`, `Shape`, `ShapeGeometry`, `ExtrudeGeometry`, `InstancedMesh`, `Sprite`, `CanvasTexture`, `Quaternion`, `Matrix4`, `Raycaster`, `Frustum`, `LineSegments`, `Points`, `MeshDepthMaterial`, `LatheGeometry`, dan lighting.

## Pemetaan penting

- `WebGLRenderer` → `Engine`, active `Scene`, render loop, resize, dan context lifecycle.
- `Group` / `Object3D` → `TransformNode`; `.add()` perlu menjadi parent assignment, sedangkan `.traverse()` menjadi traversal descendants.
- `MeshStandardMaterial` → `PBRMaterial`; `color`, `metalness`, `roughness`, alpha, texture, side, dan shadow flags memiliki properti yang tidak selalu bernama sama.
- `MeshBasicMaterial` → `StandardMaterial` dengan pencahayaan dinonaktifkan atau material khusus sesuai penggunaan.
- Buffer geometry dinamis → `VertexData` yang di-apply sebagai updatable mesh, lalu `updateVerticesData` untuk posisi/normal/color.
- `InstancedMesh` → thin instances jika data transform dapat dibatch dan material/geometry kompatibel.
- `Raycaster` → `scene.pick` / `multiPickWithRay` dengan predicate dan mask interaksi yang setara.
- Custom GLSL sky → port `ShaderMaterial` dengan shader store/uniform conversion; jangan menyalin `projectionMatrix`, `modelViewMatrix`, atau `gl_FragColor` tanpa penyesuaian.

## Status port

- **F11.18:** rumus gelombang laut dan gradien diekstrak ke `water-wave-core.js`, dipakai bersama oleh simulasi legacy dan renderer Babylon. `babylon-ocean.js` membangun grid dinamis, normal, vertex color, PBR material, dan normal map bergerak.
- **Belum dipindahkan ke renderer Babylon produksi:** sky/weather shader, renderer/camera utama, seluruh model konstruksi, bangunan, island, item, fauna, pemain, raycast interaksi, shadow anchor, post-processing, preset grafis, serta pemetaan seluruh lifecycle scene.
- **Three.js belum dilepas.** Runtime utama tetap Three.js sampai sistem-sistem di atas mempunyai parity visual/fungsional dan lulus tes browser + perangkat fisik.

## Batas verifikasi

Tes otomatis memverifikasi kesamaan matematis rumus gelombang lama, normal/gradient, buffer grid, serta kontrak update/dispose Babylon menggunakan test double. Pengujian tersebut bukan pengganti verifikasi visual pada Babylon.js nyata, Android Mali, atau FPS di perangkat.
