/* Shader pair for analytically simulated GPU rain particles (WebGL1-compatible). */
window.RAFT_SHADERS = window.RAFT_SHADERS || Object.create(null);
window.RAFT_SHADERS['gpu-rain.vert'] = `
attribute float aSeed;
uniform float uTime;
uniform float uWind;
uniform float uIntensity;
uniform float uPointSize;
varying float vAlpha;
void main() {
  float cycle = mod(uTime * 23.0 + aSeed * 41.0, 24.0);
  vec3 p = position;
  p.y = 12.0 - cycle;
  p.x += sin(uTime * 0.73 + aSeed * 31.0) * 0.28 + uWind * 0.09;
  p.z += cos(uTime * 0.61 + aSeed * 23.0) * 0.24 + uWind * 0.045;
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  gl_PointSize = clamp(uPointSize * (32.0 / max(1.0, -mvPosition.z)), 1.0, 5.0);
  vAlpha = uIntensity * (0.55 + 0.45 * fract(aSeed * 17.31 + uTime * 0.4));
}
`;
window.RAFT_SHADERS['gpu-rain.frag'] = `
uniform vec3 uColor;
varying float vAlpha;
void main() {
  vec2 p = gl_PointCoord - vec2(0.5);
  float shape = 1.0 - smoothstep(0.08, 0.47, length(vec2(p.x * 2.4, p.y * 0.42)));
  float streak = smoothstep(-0.45, -0.05, p.y) * (1.0 - smoothstep(0.12, 0.5, p.y));
  float alpha = vAlpha * shape * (0.45 + streak * 0.55);
  if (alpha < 0.015) discard;
  gl_FragColor = vec4(uColor, alpha);
}
`;
