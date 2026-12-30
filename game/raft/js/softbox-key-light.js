/* RAFT Softbox Key Light — lightweight area-style key/fill rig for Three.js r128.
   Keeps the existing sun as the sole shadow-casting key. Additional samples are shadowless,
   track the dynamic sun direction, and are quality-tiered to protect mobile GPU budgets. */
(function (root) {
  'use strict';

  const LAYOUTS = [
    [],
    [[0.38, 0.0]],
    [[-0.46, 0.0], [0.46, 0.0]],
    [[0.0, 0.42], [-0.48, -0.28], [0.48, -0.28]],
    [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]
  ];
  const ENERGY = [0, 0.045, 0.06, 0.075, 0.09];
  const SPREAD = 5.2;

  function clampQuality(value) {
    const n = Number(value);
    return Number.isFinite(n) ? Math.max(0, Math.min(4, Math.round(n))) : 0;
  }

  function create(THREE, scene, sun) {
    if (!THREE || typeof THREE.DirectionalLight !== 'function' || !scene || typeof scene.add !== 'function' ||
        !sun || !sun.position || !sun.target || !sun.target.position) return null;

    const lights = [];
    const target = sun.target; // Reuse the existing scene target; do not add extra target objects.
    const direction = new THREE.Vector3();
    const right = new THREE.Vector3();
    const up = new THREE.Vector3();
    const axis = new THREE.Vector3(0, 1, 0);
    const warm = new THREE.Color(0xfff4e8);
    let quality = 0;
    let disposed = false;

    for (let i = 0; i < 4; i++) {
      const light = new THREE.DirectionalLight(0xffffff, 0);
      light.name = 'raft-softbox-key-sample-' + (i + 1);
      light.castShadow = false;
      light.target = target;
      light.visible = false;
      light.userData = light.userData || {};
      light.userData.raftSoftboxKeyLight = true;
      scene.add(light);
      lights.push(light);
    }

    function update(source) {
      if (disposed) return false;
      source = source || sun;
      if (!source || !source.position || !source.color || !source.target || !source.target.position) return false;

      direction.subVectors(source.position, source.target.position);
      if (direction.lengthSq() < 1e-8) direction.set(0, 1, 0);
      direction.normalize();
      // Build a stable rectangular panel basis even when the sun approaches vertical.
      axis.set(0, 1, 0);
      right.crossVectors(direction, axis);
      if (right.lengthSq() < 1e-6) { axis.set(1, 0, 0); right.crossVectors(direction, axis); }
      right.normalize();
      up.crossVectors(right, direction).normalize();

      const layout = LAYOUTS[quality];
      const energy = ENERGY[quality];
      const sunIntensity = Number.isFinite(source.intensity) ? Math.max(0, source.intensity) : 0;
      const sampleIntensity = layout.length ? sunIntensity * energy / layout.length : 0;
      const color = source.color.clone ? source.color.clone() : new THREE.Color(source.color);
      if (color.lerp) color.lerp(warm, 0.18);

      for (let i = 0; i < lights.length; i++) {
        const light = lights[i];
        const offset = layout[i];
        const active = !!offset && sampleIntensity > 0.001;
        light.visible = active;
        light.intensity = active ? sampleIntensity : 0;
        if (!active) continue;
        light.color.copy(color);
        light.position.copy(source.position)
          .addScaledVector(right, offset[0] * SPREAD)
          .addScaledVector(up, offset[1] * SPREAD);
        light.target = source.target;
      }
      return true;
    }

    function setQuality(value) {
      quality = clampQuality(value);
      update(sun);
      return quality;
    }

    function dispose() {
      if (disposed) return;
      disposed = true;
      for (let i = 0; i < lights.length; i++) {
        scene.remove(lights[i]);
        lights[i].visible = false;
      }
    }

    setQuality(quality);
    return Object.freeze({
      update,
      setQuality,
      dispose,
      state: () => ({ quality, samples: LAYOUTS[quality].length, energy: ENERGY[quality], disposed })
    });
  }

  root.RAFT_SOFTBOX_KEY_LIGHT = Object.freeze({ create, clampQuality, layouts: LAYOUTS.map(layout => layout.length), energy: ENERGY.slice() });
})(typeof window !== 'undefined' ? window : globalThis);
