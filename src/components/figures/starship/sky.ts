import * as THREE from 'three'

import { RAY, SCREEN_VERTEX } from './glsl'
import { DOWNRANGE, SUN, VANTAGE } from './flight'

/**
 * Everything beyond the vehicle: stars, the last light along the horizon, and the ground.
 *
 * The horizon sits where it does at the vehicle's true altitude, √(2h/R) below eye level: at the
 * edge of the sea from the pad, five degrees down at staging height, with the atmosphere shrunk
 * from a whole sky to a thin line along the edge of the Earth. The sun is six degrees down at the
 * pad, so it stays dusk on the ground and rises only for whoever climbs past about 47 km. The ground is met by the same ray
 * that misses the sky, so it is coast and water low down, cloud and dark ocean from above.
 */
const FRAGMENT = /* glsl */ `
#define EARTH 6371.0
#define SUN_AT ${SUN.azimuth.toFixed(4)}
#define SUN_BELOW ${SUN.below.toFixed(4)}
precision highp float;
precision highp sampler3D;
in vec2 vUv;
out vec4 outColor;
${RAY}
uniform float uAltitude;
uniform vec3 uFlame;
uniform float uFlamePower;
uniform float uTexel;
uniform float uSun;
uniform sampler3D uNoise;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p, float layer) { return texture(uNoise, vec3(p, layer)).r; }

/** One depth of stars on a grid over azimuth and elevation, each at least a pixel across. */
float stars(vec2 a, float cells, float keep) {
  vec2 g = a * cells;
  vec2 id = floor(g);
  float h = hash(id);
  if (h > keep) return 0.0;
  vec2 at = vec2(hash(id + 17.0), hash(id + 41.0)) * 0.8 + 0.1;
  float size = max(uTexel * cells * 0.7, 0.012);
  float d = length(g - id - at) / size;
  return exp(-d * d) * pow(hash(id + 5.0), 7.0) * 2.2;
}

vec3 noise3(vec3 p) { return texture(uNoise, p).rgb; }

/** A layer of noise repeating every so many km, let go where it is finer than the pixels are. */
float layer(vec3 p, float tile, float foot, int kind) {
  float seen = smoothstep(0.05, 0.012, foot / tile);
  if (seen <= 0.0) return 0.0;
  vec3 n = noise3(p / tile);
  return (kind == 0 ? n.r - 0.5 : n.g - 0.56) * seen;
}

/** Cloud over a place on the globe, km from its middle: weather systems, then streets, then cells. */
float cloudOver(vec3 p, float foot) {
  vec3 bend = noise3(p / 3900.0 + 0.21) - 0.5;
  vec3 q = p + bend * 1150.0;
  float system = layer(q, 3300.0, foot, 0) * 1.5 + layer(q + 91.0, 1240.0, foot, 0) * 0.95;
  float fine = layer(q + bend * 420.0, 470.0, foot, 1) * 0.6 + layer(q, 171.0, foot, 0) * 0.42 + layer(q, 63.0, foot, 1) * 0.3 + layer(p, 21.0, foot, 0) * 0.16;
  return system + fine;
}

void main() {
  vec3 dir = rayAt(vUv);
  float azimuth = atan(dir.x, -dir.z);
  float elevation = asin(clamp(dir.y, -1.0, 1.0));
  float thin = 1.0 - exp(-uAltitude / 9000.0);
  // From high up the Earth is drawn as from ${VANTAGE + 1} times the height, where it reads as a globe and not
  // as a haze seen edge on. The camera tips down by as much, so the horizon keeps its place.
  float height = max(uAltitude, 0.0) / 1000.0 * (1.0 + ${VANTAGE.toFixed(1)} * thin);
  float dip = sqrt(2.0 * height / EARTH) * 0.86;
  float rise = sqrt(2.0 * max(uAltitude, 0.0) / 6371000.0) * 0.86 - SUN_BELOW;
  float above = elevation + dip + azimuth * azimuth * 0.07 * thin;

  vec3 col = vec3(0.0);
  // The sun is under the horizon, downrange.
  float toward = 0.5 + 0.5 * exp(-pow((azimuth - SUN_AT) / 0.42, 2.0)) + 0.8 * uSun * exp(-pow((azimuth - SUN_AT) / 0.13, 2.0));
  vec2 sun = vec2((azimuth - SUN_AT) * cos(elevation), elevation + dip - rise);
  float off = length(sun);
  // Blue air everywhere; the light only warms close round the sun.
  float warmth = 0.6 * exp(-pow((azimuth - SUN_AT) / mix(0.2, 0.07, uSun), 2.0));
  vec3 lowAir = mix(vec3(0.36, 0.62, 1.0), vec3(1.0, 0.66, 0.4), warmth);
  vec3 highAir = vec3(0.07, 0.22, 0.66);
  if (above > 0.0) {
    float low = exp(-above / mix(0.055, 0.0042, thin));
    float high = exp(-above / mix(0.22, 0.017, thin));
    col += lowAir * low * mix(0.12, 0.66, thin) * toward;
    col += highAir * high * mix(0.13, 0.42, thin) * toward;
    vec2 a = vec2(azimuth, elevation);
    float field = stars(a, 34.0, 0.5) + 0.6 * stars(a + 3.1, 78.0, 0.5) + 0.3 * stars(a + 7.7, 150.0, 0.45);
    col += vec3(0.92, 0.95, 1.0) * field * (1.0 - min(low + high * 0.7, 1.0)) * mix(0.35, 1.0, thin);
    // Thin cloud low over the sea, seen only against the glow.
    float bank = noise(vec2(azimuth * 0.9, elevation * 7.0), 0.3) * smoothstep(0.16, 0.02, above) * (1.0 - thin);
    col *= 1.0 - 0.65 * smoothstep(0.42, 0.75, bank);
    // The sun itself, half a degree across, and its glare.
    col += uSun * (vec3(1.0, 0.92, 0.8) * (55.0 * smoothstep(0.0052, 0.0043, off) + 1.3 * exp(-off / 0.009)) + vec3(1.0, 0.72, 0.46) * 0.13 * exp(-off / 0.05));
  } else {
    float eye = max(uEye.y, uAltitude);
    float reach = eye / max(-above, 0.0012);
    vec2 g = uEye.xz + normalize(dir.xz) * reach;
    vec3 haze = (lowAir * mix(0.12, 0.5, thin) + highAir * 0.12) * toward;

    if (thin < 0.6) {
      // Low: a dark flat coast with the pads on it and still water beyond and before.
      float near = smoothstep(900.0, 260.0, min(length((g - vec2(0.0, -60.0)) * vec2(1.0, 1.5)), length((g - vec2(${DOWNRANGE.toFixed(1)}, -60.0)) * vec2(1.0, 1.5))));
      float shore = noise(g * 0.0009, 0.1) * 0.6 + noise(g * 0.004, 0.6) * 0.4;
      float land = smoothstep(0.49, 0.52, shore + near * 0.35 - 0.05);
      float speck = noise(g * 0.02, 0.8);
      vec3 to = uFlame - vec3(g.x, 0.0, g.y);
      float d2 = dot(to, to) + 400.0;
      float lit = uFlamePower * max(to.y, 0.0) / sqrt(d2) / d2;
      vec3 warm = vec3(1.0, 0.62, 0.3);
      vec3 earth = vec3(0.009, 0.013, 0.02) * (0.6 + speck) + warm * lit * 900.0 * (0.4 + speck);
      // Water: the sky's glow at a grazing angle, and the flame as a long broken streak.
      vec2 ripple = (vec2(noise(g * vec2(0.012, 0.05), 0.2), noise(g * vec2(0.03, 0.012), 0.7)) - 0.5) * 0.16;
      vec3 bounce = normalize(vec3(dir.x + ripple.x, -dir.y + abs(ripple.y) * 0.8, dir.z));
      float glint = pow(max(dot(bounce, normalize(to)), 0.0), 260.0);
      float fresnel = mix(0.08, 1.0, pow(1.0 - clamp(-dir.y * 3.0, 0.0, 1.0), 4.0));
      vec3 water = haze * fresnel * (0.35 + 0.5 * noise(g * vec2(0.004, 0.02), 0.4)) + warm * glint * uFlamePower * 0.35 + warm * lit * 120.0;
      vec3 low = mix(water, earth, land);
      col = mix(low, haze * 0.9, smoothstep(2500.0, 26000.0, reach)) * (1.0 - thin / 0.6);
    }
    // High: the globe. Where the ray lands, by the angle it makes at the surface.
    float outward = 1.0 + height / EARTH;
    float down = acos(min(1.0 / outward, 1.0)) - above;
    float slant = asin(min(outward * cos(down), 1.0));
    float around = slant - (1.5707963 - down);
    float steep = max(cos(slant), 0.012);
    float km = EARTH * sin(around) / max(cos(down), 0.05);
    vec3 up = vec3(sin(around) * sin(azimuth), cos(around), -sin(around) * cos(azimuth));
    vec3 place = up * EARTH + vec3(uEye.x * 0.05 + 2140.0, 0.0, 860.0);
    float foot = km * uTexel / sqrt(steep);

    // Land and sea.
    float ground = layer(place + 333.0, 5200.0, foot, 0) * 1.5 + layer(place, 1500.0, foot, 0) * 0.55 + layer(place, 390.0, foot, 0) * 0.24 + layer(place, 96.0, foot, 0) * 0.1;
    float land = smoothstep(0.345, 0.357, ground);
    float shelf = smoothstep(0.27, 0.35, ground);
    vec3 sea = mix(vec3(0.003, 0.02, 0.078), vec3(0.008, 0.085, 0.15), shelf * 0.6);
    vec3 soil = mix(vec3(0.012, 0.036, 0.014), vec3(0.075, 0.062, 0.034), smoothstep(0.42, 0.66, noise3(place / 820.0).r + 0.3 * layer(place, 74.0, foot, 0)));
    vec3 globe = mix(sea, soil, land);

    // Cloud, brighter on the side toward the sun, with its shadow on what lies the other way.
    vec3 toSun = normalize(vec3(sin(SUN_AT), 0.0, -cos(SUN_AT)));
    float here = cloudOver(place, foot);
    float sunward = cloudOver(place + toSun * 16.0, foot);
    float cloud = smoothstep(0.02, 0.3, here);
    float shadow = smoothstep(0.02, 0.3, sunward) * (1.0 - cloud);
    globe *= 1.0 - 0.55 * shadow;
    float relief = clamp(0.8 + (here - sunward) * 3.2, 0.42, 1.35);
    globe = mix(globe, vec3(0.5, 0.56, 0.64) * relief, cloud * 0.94);

    // The sun on open water, broad and broken.
    float glint = exp(-pow((azimuth - SUN_AT) / 0.06, 2.0)) * (1.0 - cloud) * (1.0 - land) * uSun;
    globe += vec3(1.0, 0.86, 0.66) * glint * 0.16 * smoothstep(0.5, 0.1, steep);
    globe *= 0.62 + 0.5 * uSun;

    // The air in front of it: blue, and all there is to see at the very edge.
    vec3 rim = (lowAir * mix(0.12, 0.66, thin) + highAir * mix(0.13, 0.42, thin)) * toward;
    float veil = exp(-steep / 0.13);
    vec3 deck = globe * (1.0 - 0.8 * veil) + vec3(0.05, 0.15, 0.4) * (0.1 + 0.95 * veil);
    deck = mix(deck, rim, exp(above / 0.0032));
    col += deck * smoothstep(0.2, 0.6, thin);
  }
  outColor = vec4(col, 1.0);
}`

export function createSky(noise: THREE.Data3DTexture | THREE.Texture) {
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: SCREEN_VERTEX,
    fragmentShader: FRAGMENT,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uUnproject: { value: new THREE.Matrix4() },
      uEye: { value: new THREE.Vector3() },
      uAltitude: { value: 0 },
      uFlame: { value: new THREE.Vector3() },
      uFlamePower: { value: 0 },
      uTexel: { value: 0.001 },
      uSun: { value: 0 },
      uNoise: { value: noise },
    },
  })
  const geometry = new THREE.PlaneGeometry(2, 2)
  const mesh = new THREE.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = -10
  return {
    mesh,
    uniforms: material.uniforms,
    dispose() {
      geometry.dispose()
      material.dispose()
    },
  }
}
