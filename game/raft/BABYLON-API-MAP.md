# Peta runtime Raft — Babylon.js native

## Jalur produksi

`index.html` memuat Babylon.js 9.40.0, modul gameplay dan `babylon-native-runtime.js`, kemudian `raft.js`. `raft.js` membuat renderer melalui `RAFT_BABYLON_NATIVE.createRenderer()` dan menggunakan `RAFT_NATIVE_API` sebagai factory geometri/material yang mengembalikan objek native Babylon.

| Kebutuhan | Implementasi native |
|---|---|
| Engine / loop frame | `BABYLON.Engine`, pemanggilan `Scene.render()` dari loop game |
| Scene | `BABYLON.Scene` |
| Kamera pemain | `BABYLON.UniversalCamera` |
| Mesh / hierarki | `BABYLON.Mesh` dan `BABYLON.TransformNode` |
| Buffer geometri | `BABYLON.VertexData`, `VertexBuffer`, `updateVerticesData` |
| Primitive | `BABYLON.MeshBuilder` |
| Material PBR | `BABYLON.PBRMaterial` |
| Material unlit | `BABYLON.StandardMaterial` dengan pencahayaan dinonaktifkan |
| Shader langit | `BABYLON.ShaderMaterial` |
| Canvas texture | `BABYLON.DynamicTexture` |
| Bayangan | `BABYLON.ShadowGenerator` |
| Refleksi | `BABYLON.ReflectionProbe` |
| Instancing | `thinInstanceSetBuffer` |
| Picking | `Scene.createPickingRay` dan `Scene.multiPickWithRay` |

## Ketentuan migrasi

- Tidak ada `<script>` Three.js pada halaman Raft produksi.
- Tidak ada `THREE`, `window.THREE`, atau `T.*` renderer yang aktif.
- Tidak ada renderer bridge atau fallback Three.js yang dimuat.
- File historis disimpan hanya di `backup/F11.21-threejs-rollback/` dan tidak direferensikan halaman runtime.
- Seluruh mesh, material, texture, light, camera, scene, dan engine yang dibuat factory adalah instance BABYLON.

## Verifikasi

`npm run audit:babylon` memeriksa urutan script, tidak adanya script/fallback/bridge Three.js, penggunaan renderer native, dan lokasi rollback. `tests/babylon-native-runtime.test.js` memeriksa kontrak runtime. Tes statis tidak menggantikan tes visual di browser atau perangkat Android.
