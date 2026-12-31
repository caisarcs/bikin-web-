/* One shader: GLSL is kept intact in template literals for a later .glsl split. */
window.RAFT_SHADERS = window.RAFT_SHADERS || Object.create(null);

window.RAFT_SHADERS['sky.vert'] = `
varying vec3 v;
void main() {
  v = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

window.RAFT_SHADERS['sky.frag'] = `
varying vec3 v;
uniform vec3 s, hz, zn;
uniform float t, cv, ng;
uniform float rn, fg, ws;
uniform float sh, ha, mi;

#if RAFT_SKY_LOW == 1
float lowHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5);
}
float lowNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(lowHash(i), lowHash(i + vec2(1.0, 0.0)), f.x),
    mix(lowHash(i + vec2(0.0, 1.0)), lowHash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
void main() {
  vec3 d = normalize(v);
  float y = max(d.y, 0.0);
  float sd = max(dot(d, s), 0.0);
  float coverage = clamp(cv, 0.0, 1.0);
  float rain = clamp(rn, 0.0, 1.0);
  float fog = clamp(fg * 35.0, 0.0, 0.8);
  float wind = clamp(ws, 0.5, 2.2);
  vec3 c = mix(hz, zn, pow(y, 0.52));
  float airDepth = min(4.0, 1.0 / max(0.12, y + 0.08));
  float rayleighPhase = 0.75 * (1.0 + sd * sd);
  float mieG = 0.76;
  float miePhase = (1.0 - mieG * mieG) / (pow(max(1.0 + mieG * mieG - 2.0 * sd * mieG, 0.08), 1.5) * (2.0 + mieG * mieG));
  vec3 betaR = vec3(0.0058, 0.0135, 0.0331);
  vec3 betaM = vec3(0.0040, 0.0040, 0.0040) * clamp(mi, 0.75, 1.6);
  vec3 transmittance = exp(-(betaR + betaM) * airDepth * 0.12);
  float daylight = clamp(s.y * 2.0 + 0.2, 0.0, 1.0);
  vec3 inScatter = (betaR * rayleighPhase * vec3(0.72, 0.86, 1.0)
    + betaM * miePhase * vec3(1.0, 0.78, 0.58)) * airDepth * 1.7 * daylight;
  c = c * mix(vec3(1.0), transmittance, 0.82) + inScatter;
  float low = 1.0 - smoothstep(-0.05, 0.45, s.y);
  c += vec3(1.0, 0.62, 0.38) * pow(1.0 - y, 5.0) * low * 0.38 * (1.0 - ng);
  c += vec3(1.0, 0.72, 0.48) * (pow(sd, 8.0) * 0.2 + pow(sd, 180.0) * 1.1);

  // Denser scattered-cloud baseline; single-octave value noise keeps touch GPU cost low.
  vec2 cloudUV = d.xz / (d.y + 0.30) * 2.45 + vec2(t * 0.009 * wind, t * 0.004 * wind);
  float cloudNoise = lowNoise(cloudUV);
  float cloudThreshold = mix(0.76, 0.28, coverage);
  float cloudMask = smoothstep(cloudThreshold, min(0.995, cloudThreshold + 0.18), cloudNoise)
    * smoothstep(0.015, 0.22, d.y);
  vec3 cloudColor = mix(vec3(0.82, 0.87, 0.94), vec3(0.31, 0.37, 0.47), smoothstep(0.18, 0.95, rain));
  cloudColor = mix(cloudColor, hz, fog * 0.48);
  cloudColor *= 1.0 - ng * 0.22;
  c = mix(c, cloudColor, cloudMask * mix(0.42, 0.98, coverage));
  c = mix(c, hz, clamp(fog * 0.26 * smoothstep(0.0, 0.48, 1.0 - y) + ha * 0.12 * pow(1.0 - y, 5.0), 0.0, 0.82));
  c *= 1.0 - rain * 0.075;

  float star = step(0.9975, fract(sin(dot(floor(d.xz * 250.0), vec2(127.1, 311.7))) * 43758.5))
    * step(0.08, d.y) * (1.0 - coverage) * ng;
  c += vec3(0.75, 0.84, 1.0) * star;
  gl_FragColor = vec4(c, 1.0);
}
#else
float h(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5);
}
float n(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(h(i), h(i + vec2(1.0, 0.0)), f.x),
    mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
float cloudHash3(vec3 p) {
  return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5);
}
float cloudNoise3(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = mix(cloudHash3(i), cloudHash3(i + vec3(1.0, 0.0, 0.0)), f.x);
  float b = mix(cloudHash3(i + vec3(0.0, 1.0, 0.0)), cloudHash3(i + vec3(1.0, 1.0, 0.0)), f.x);
  float c0 = mix(cloudHash3(i + vec3(0.0, 0.0, 1.0)), cloudHash3(i + vec3(1.0, 0.0, 1.0)), f.x);
  float c1 = mix(cloudHash3(i + vec3(0.0, 1.0, 1.0)), cloudHash3(i + vec3(1.0, 1.0, 1.0)), f.x);
  return mix(mix(a, b, f.y), mix(c0, c1, f.y), f.z);
}
float marchCloudVolume(vec3 direction, float coverage, float wind) {
  float transmittance = 1.0, opacity = 0.0;
  float threshold = mix(0.82, 0.47, coverage);
  for (int i = 0; i < 5; i++) {
    float depth = 2.0 + float(i) * 1.1;
    vec3 samplePoint = direction * depth;
    samplePoint.x += t * 0.012 * wind;
    samplePoint.z += t * 0.005 * wind;
    float layer = smoothstep(-0.06, 0.08, samplePoint.y)
      * (1.0 - smoothstep(0.62, 0.98, samplePoint.y));
    vec3 volumeUVW = samplePoint * vec3(0.52, 1.18, 0.52) + vec3(3.1, 0.0, 7.3);
    float coarseDensity = cloudNoise3(volumeUVW);
    float fineDensity = cloudNoise3(volumeUVW * 2.03 + vec3(1.7, 4.2, 2.8));
    float density = smoothstep(threshold, min(0.98, threshold + 0.16), coarseDensity - fineDensity * 0.16) * layer;
    float light = 0.58 + 0.42 * max(dot(normalize(s + vec3(0.0, 0.18, 0.0)), normalize(direction + vec3(0.0, 0.4, 0.0))), 0.0);
    float contribution = transmittance * density * 0.24;
    opacity += contribution * light;
    transmittance *= 1.0 - density * 0.27;
  }
  return clamp(opacity, 0.0, 0.78);
}
float fb(vec2 p) {
  float a = 0.5, r = 0.0;
  for (int i = 0; i < FBN; i++) {
    r += a * n(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return r;
}
void main() {
  vec3 d = normalize(v);
  float y = max(d.y, 0.0), dy = 1.0 - ng, sd = max(dot(d, s), 0.0);
  float coverage = clamp(cv, 0.0, 1.0);
  float rain = clamp(rn, 0.0, 1.0);
  float fog = clamp(fg * 35.0, 0.0, 0.8);
  float wind = clamp(ws, 0.5, 2.2);
  vec3 c = mix(hz, zn, pow(y, 0.45));
  float airDepth = min(4.0, 1.0 / max(0.12, y + 0.08));
  float rayleighPhase = 0.75 * (1.0 + sd * sd);
  float mieG = 0.76;
  float miePhase = (1.0 - mieG * mieG) / (pow(max(1.0 + mieG * mieG - 2.0 * sd * mieG, 0.08), 1.5) * (2.0 + mieG * mieG));
  vec3 betaR = vec3(0.0058, 0.0135, 0.0331);
  vec3 betaM = vec3(0.0040, 0.0040, 0.0040) * clamp(mi, 0.75, 1.6);
  vec3 transmittance = exp(-(betaR + betaM) * airDepth * 0.12);
  float daylight = clamp(s.y * 2.0 + 0.2, 0.0, 1.0);
  vec3 inScatter = (betaR * rayleighPhase * vec3(0.72, 0.86, 1.0)
    + betaM * miePhase * vec3(1.0, 0.78, 0.58)) * airDepth * 1.7 * daylight;
  c = c * mix(vec3(1.0), transmittance, 0.82) + inScatter;
  float low = 1.0 - smoothstep(-0.05, 0.45, s.y);
  vec2 sxz = normalize(s.xz + vec2(1e-4));
  float az = max(dot(d.xz, sxz) / max(length(d.xz), 0.001), 0.0);
  c += vec3(1.0, 0.62, 0.38) * pow(1.0 - y, 5.0) * pow(az, 3.0) * low * 0.55 * dy;
  c += vec3(1.0, 0.72, 0.45) * pow(sd, 4.0) * 0.26 * dy
    + vec3(1.0, 0.86, 0.62) * pow(sd, 48.0) * 0.4 * dy
    + vec3(1.0, 0.96, 0.88) * pow(sd, 1200.0) * 4.0 * dy;
  vec3 mn = -s;
  float md = max(dot(d, mn), 0.0), mv = ng * (1.0 - coverage * 0.85) * step(0.0, d.y);
  c += vec3(0.75, 0.85, 1.0) * (pow(md, 60.0) * 0.12 + pow(md, 6.0) * 0.03) * mv
    + vec3(0.92, 0.95, 1.0) * smoothstep(0.99935, 0.9997, md) * mv * 0.9;
  vec2 sp = d.xz / (d.y + 0.25) * 70.0;
  float hs = h(floor(sp));
  c += vec3(step(0.988, hs) * smoothstep(0.15, 0.5, d.y) * ng * (1.0 - coverage) * (0.6 + 0.4 * sin(t * 2.0 + hs * 60.0)));
  if (ng > 0.02 && coverage < 0.95 && d.y > 0.03) {
    vec2 q = d.xz / (d.y + 0.28);
    float r = length(q), a = atan(q.y, q.x), fa = smoothstep(0.04, 0.22, d.y);
    vec3 au = vec3(0.0);
    for (int i = 0; i < 2; i++) {
      float fi = float(i);
      float w = sin(a * 2.0 + t * 0.04 + fi) * 0.5
        + sin(a * 5.0 - t * 0.06) * 0.3
        + sin(a * 9.0 + t * 0.03 + fi * 2.0) * 0.2;
      float rc = 1.05 + fi * 0.65 + w * 0.18;
      float u = r - rc;
      float band = exp(-u * u * (u > 0.0 ? 18.0 : 3.5));
      float ray = 0.55 + 0.45 * sin(a * 50.0 + sin(a * 11.0 + t * 0.2 + fi) * 2.0);
      float am = smoothstep(-0.2, 0.6, sin(a * 3.0 + fi * 1.7 + t * 0.03) * 0.6 + sin(a * 7.0 - t * 0.05) * 0.4);
      vec3 col = mix(vec3(0.55, 0.25, 0.95), vec3(0.1, 1.0, 0.55), smoothstep(-0.45, 0.25, u));
      au += col * band * ray * am * (1.0 - 0.35 * fi);
    }
    c += au * 1.15 * ng * ng * (1.0 - coverage * 0.8) * fa;
  }
  float bk = smoothstep(0.42, 0.78, fb(vec2(d.x * 3.0 + y * 30.0, d.z * 3.0 + y * 17.0)))
    * smoothstep(0.0, 0.025, d.y) * (1.0 - smoothstep(0.05, 0.2, d.y));
  vec3 bc = mix(vec3(0.74, 0.79, 0.9), vec3(1.0, 0.66, 0.5), low * 0.7) * (1.0 - ng * 0.85) + hz * 0.25;
  c = mix(c, bc, bk * 0.6);

  // Main cloud deck uses broader coverage and finer cloud breakup; higher coverage lowers the density threshold,
  // rain darkens the underside,
  // fog softens the horizon, and wind advects the cloud field without rebuilding the material.
  if (d.y > 0.0) {
    vec2 q = d.xz / (d.y + 0.1) * 1.55 + vec2(t * 0.012 * wind, t * 0.005 * wind);
    float a = fb(q);
    float threshold = mix(0.74, 0.27, coverage);
    float cloudMask = smoothstep(threshold, min(0.995, threshold + 0.22), a) * smoothstep(0.0, 0.2, d.y);
    float volumeMask = marchCloudVolume(d, coverage, wind);
    cloudMask = max(cloudMask, volumeMask * mix(0.42, 0.92, coverage));
    float sh = clamp(0.5 + max(dot(d, s), 0.0) * 0.35 + (a - threshold) * 0.45, 0.0, 1.0);
    float rainShade = smoothstep(0.12, 0.95, rain);
    vec3 fairCloud = mix(vec3(0.64, 0.69, 0.77), vec3(1.0, 0.91, 0.8), low * 0.65);
    vec3 stormCloud = mix(vec3(0.43, 0.49, 0.58), vec3(0.19, 0.23, 0.31), rainShade);
    vec3 lit = mix(fairCloud, stormCloud, rainShade);
    lit = mix(lit * (0.62 + 0.38 * sh), hz * 1.35, 0.2 + fog * 0.28);
    lit *= 1.0 - ng * 0.18;
    c = mix(c, lit, cloudMask * mix(0.24, 0.96, coverage));
  }
  // Directional crepuscular shafts: one analytic angular pattern, no extra render pass.
  // Cloud gaps reveal the light; storm rain and night fade the effect naturally.
  if (sh > 0.001 && d.y > -0.02) {
    vec3 sunAxis = normalize(s + vec3(0.0, 0.0001, 0.0));
    vec3 rayRight = normalize(cross(sunAxis, vec3(0.0, 1.0, 0.0)) + vec3(0.0001, 0.0, 0.0));
    vec3 rayUp = normalize(cross(rayRight, sunAxis));
    float rayAngle = atan(dot(d, rayUp), dot(d, rayRight));
    float rayNoise = n(vec2(rayAngle * 3.1 + d.y * 4.0, rayAngle * 1.7 - d.x * 2.0) * 6.0);
    float rayPattern = pow(max(0.0, 0.5 + 0.5 * sin(rayAngle * 24.0 + rayNoise * 3.2)), 9.0);
    float rayCone = pow(sd, 5.0);
    float cloudBreakup = smoothstep(0.10, 0.38, coverage) * (1.0 - smoothstep(0.78, 0.98, coverage));
    float rayEnergy = rayPattern * rayCone * cloudBreakup * sh * (1.0 - rain * 0.72) * (1.0 - ng * 0.72);
    c += vec3(1.0, 0.78, 0.55) * rayEnergy * 0.19;
  }
  c = mix(c, hz, clamp(pow(1.0 - y, 5.0) * (0.7 + fog * 0.22) + ha * pow(1.0 - y, 4.2) * 0.14, 0.0, 0.9));
  c *= 1.0 - rain * 0.09;
  gl_FragColor = vec4(c, 1.0);
}
#endif
`;
