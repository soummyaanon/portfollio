import * as THREE from 'three'

import { altitude, attitude, downrange, EVENT, lift, MOUNT_HEIGHT } from './flight'
import { RAY, SCREEN_VERTEX } from './glsl'

/**
 * What is not solid: the exhaust and the cloud it raises, marched together so that each hides and
 * lights the other. Written to its own smaller target as light added (rgb) and what is left of the
 * light behind it (a), and laid over the solid scene afterwards.
 *
 * The exhaust is a jet, in its own coordinates: a bright core shredded at the edge by turbulence
 * carried down it. At sea level the air holds it to a column, with the standing shocks of an
 * engine run below its design altitude; with the air gone it opens into a wide, faint, blue-white
 * bell. The cloud is water and dust driven out along the ground by that jet: billows of noise
 * moving outward and rising, lit from inside by the flame and thinned toward it by the light
 * they absorb. The same dust and water hangs along the path the stack has taken, each stretch of
 * it as old as the time since the stack was there, spreading and sheared by the wind.
 *
 * Two things belong to the air round the vehicle: the cone of cloud that condenses on it as it
 * passes the speed of sound, and the glow ahead of the booster's base as it falls back.
 */

/** Noise that tiles in every direction: r billows, g finer billows, b soft, drawn slice by slice. */
export const NOISE_SIZE = 64
export const NOISE_FRAGMENT = /* glsl */ `
precision highp float;
in vec2 vUv;
out vec4 outColor;
uniform float uSlice;
vec3 hash3(vec3 p, float period) {
  p = mod(p, period);
  vec3 q = fract(p * vec3(0.1031, 0.1030, 0.0973) + period * 0.017);
  q += dot(q, q.yxz + 33.33);
  return fract((q.xxy + q.yxx) * q.zyx);
}
float worley(vec3 p, float period) {
  p *= period;
  vec3 id = floor(p);
  vec3 f = p - id;
  float best = 1.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 o = vec3(x, y, z);
    vec3 d = o + hash3(id + o, period) - f;
    best = min(best, dot(d, d));
  }
  return 1.0 - min(sqrt(best), 1.0);
}
float value(vec3 p, float period) {
  p *= period;
  vec3 id = floor(p);
  vec3 f = p - id;
  f = f * f * (3.0 - 2.0 * f);
  vec4 a, b;
  for (int i = 0; i < 4; i++) {
    vec3 o = vec3(i & 1, i >> 1, 0);
    a[i] = hash3(id + o, period).x;
    b[i] = hash3(id + o + vec3(0, 0, 1), period).x;
  }
  vec4 m = mix(a, b, f.z);
  return mix(mix(m.x, m.y, f.x), mix(m.z, m.w, f.x), f.y);
}
void main() {
  vec3 p = vec3(vUv, uSlice);
  float soft = value(p, 4.0) * 0.5 + value(p, 8.0) * 0.28 + value(p, 16.0) * 0.15 + value(p, 32.0) * 0.07;
  float big = worley(p, 4.0) * 0.62 + worley(p, 8.0) * 0.26 + worley(p, 16.0) * 0.12;
  float fine = worley(p, 8.0) * 0.6 + worley(p, 16.0) * 0.4;
  outColor = vec4(soft, big, fine, 1.0);
}`

const FRAGMENT = /* glsl */ `
precision highp float;
precision highp sampler3D;
in vec2 vUv;
out vec4 outColor;
${RAY}
uniform sampler2D uDepth;
uniform sampler3D uNoise;
uniform float uTime;
#define JETS 4
uniform vec3 uJet[JETS];
uniform vec3 uJetWay[JETS];
/** Radius of the lit engines, visible length, power, and air pressure, 1 at sea level. */
uniform vec4 uJetShape[JETS];
/** How far the oncoming air spreads each, 0 none; below zero, cold gas that only catches light. */
uniform float uJetFlare[JETS];
/** Middle on the ground (x, z), how long it has been fed, s, and how much of it there is, 0 … 1. */
uniform vec4 uCloud;
/** Size of it: how far out, how high. */
uniform vec2 uCloudSize;
/** The flame as a light on the cloud. */
uniform vec3 uLamp;
uniform float uLampPower;
/** When the stack passed each height, s, and how far downrange it was there. */
uniform sampler2D uPath;
uniform float uPathTop;
uniform float uClock;
uniform float uTrail;
/** The vehicle's axis for the air effects: a point on it and the way it is moving. */
uniform vec3 uAirAt;
uniform vec3 uAirWay;
uniform float uVapour;
uniform vec3 uBase;
uniform float uHeat;
uniform float uSun;

float dither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

float jetWidth(float z, float radius, float pressure, float flare) {
  // Pinched in just below the nozzles, then slowly wider as it drags the air along.
  float dense = radius * (0.92 + 0.0085 * z - 0.12 * exp(-z * 0.12));
  float open = radius + 3.4 * sqrt(max(z, 0.0) * radius) * 0.62;
  return mix(open, dense, sqrt(pressure)) * (1.0 + flare * smoothstep(0.0, radius * 9.0, z));
}

/** Light given off by one jet along the ray, and the distance to the middle of it. */
vec4 jet(int i, vec3 eye, vec3 dir, float stopAt, float jitter) {
  vec4 shape = uJetShape[i];
  if (shape.z < 0.004) return vec4(0.0, 0.0, 0.0, 1e9);
  vec3 base = uJet[i];
  vec3 way = uJetWay[i];
  bool cold = uJetFlare[i] < 0.0;
  float flare = max(uJetFlare[i], 0.0);
  float reach = shape.y * mix(2.6, 1.0, sqrt(shape.w)) * mix(0.35, 1.0, shape.z) / (1.0 + 0.8 * flare);
  float widest = jetWidth(reach, shape.x, shape.w, flare) * 1.35;

  // The stretch of the ray inside a cylinder round the jet, cut at its two ends.
  vec3 o = eye - base;
  float dw = dot(dir, way);
  float ow = dot(o, way);
  vec3 d = dir - way * dw;
  vec3 q = o - way * ow;
  float a = dot(d, d);
  float b = dot(q, d);
  float disc = b * b - a * (dot(q, q) - widest * widest);
  if (disc < 0.0) return vec4(0.0, 0.0, 0.0, 1e9);
  float root = sqrt(disc);
  float t0 = (-b - root) / a;
  float t1 = (-b + root) / a;
  float z0 = (0.0 - ow) / dw;
  float z1 = (reach - ow) / dw;
  if (abs(dw) > 1e-4) {
    t0 = max(t0, min(z0, z1));
    t1 = min(t1, max(z0, z1));
  }
  t1 = min(t1, stopAt);
  if (t1 <= t0) return vec4(0.0, 0.0, 0.0, 1e9);

  const int STEPS = 30;
  float stride = (t1 - t0) / float(STEPS);
  vec3 light = vec3(0.0);
  float flow = uTime * mix(1.1, 2.6, shape.w);
  for (int k = 0; k < STEPS; k++) {
    vec3 p = o + dir * (t0 + (float(k) + jitter) * stride);
    float z = dot(p, way);
    // Seen exactly side on, the cut at its two ends above says nothing; it holds here.
    if (z < 0.0 || z > reach) continue;
    vec3 side = p - way * z;
    float r = length(side);
    float s = z / reach;
    float w = jetWidth(z, shape.x, shape.w, flare);
    // Turbulence rides down the jet; finer and faster than the eye follows, coarser further on.
    vec3 n = side / (w * 5.0) + way * (z / (shape.x * 16.0) - flow);
    float rough = texture(uNoise, n).r * 0.55 + texture(uNoise, n * 2.7 + 0.3).g * 0.3 + texture(uNoise, n * vec3(6.1, 7.3, 6.1) - way * flow * 1.4).b * 0.15;
    float fray = mix(0.26, 1.7, smoothstep(0.0, 0.7, s)) * mix(0.32, 1.0, shape.w) + 0.5 * flare;
    float e = r / w + (0.5 - rough) * fray;
    float body = smoothstep(1.0, 0.45, e);
    if (body <= 0.0) continue;
    float core = smoothstep(0.75, 0.0, e);
    float fade = pow(max(1.0 - s, 0.0), 1.35) * smoothstep(0.0, 0.01, s + 0.004);

    // Standing shocks: bright knots at even spacing, weaker down the jet, gone in thin air.
    float knot = pow(0.5 + 0.5 * cos(z / shape.x * 2.05), 5.0) * exp(-z / (shape.x * 9.0)) * core * shape.w;

    vec3 dense = mix(vec3(1.0, 0.36, 0.08), vec3(1.0, 0.8, 0.52), clamp(core * 1.25 - s * 0.55, 0.0, 1.0));
    dense = mix(dense, vec3(0.72, 0.62, 1.0), 0.5 * exp(-z / (shape.x * 1.4)));
    vec3 rare = mix(vec3(0.2, 0.34, 0.9), vec3(0.85, 0.88, 1.0), core * exp(-s * 4.0));
    float spread = shape.x / w;
    float strength = mix(3.2 * spread * spread, 2.3 * spread, sqrt(shape.w));
    vec3 world = p + base;
    float ground = smoothstep(-1.0, 9.0, world.y);
    if (cold) {
      light += vec3(0.72, 0.8, 0.95) * body * fade * spread * (0.35 + 1.2 * uSun);
      continue;
    }
    // Thin gas high up catches the sun before anything on the ground does.
    rare += vec3(1.0, 0.86, 0.7) * 0.22 * uSun;
    light += mix(rare, dense, sqrt(shape.w)) * (body * (0.35 + 1.5 * core) + 2.6 * knot) * strength * fade * ground;
  }
  light *= stride / shape.x * shape.z;
  return vec4(light, 0.5 * (t0 + t1));
}

/** How thick the cloud is at a point. */
float cloudAt(vec3 p, bool fine) {
  vec2 out2 = p.xz - uCloud.xy;
  float r = length(out2);
  // It does not spread evenly: the trench and the wind send it further some ways than others.
  vec2 way = out2 / max(r, 1.0);
  float lobe = texture(uNoise, vec3(way * 0.23 + uCloud.x * 0.0007, 0.4)).r;
  float far = r / (uCloudSize.x * (0.55 + 0.9 * lobe));
  // Low over the middle where the jet comes down, highest in a ring round it, thinning outward.
  float crest = uCloudSize.y * (0.42 + 0.95 * smoothstep(0.02, 0.34, far) * smoothstep(1.15, 0.3, far));
  float shape = 1.0 - pow(far, 1.5) - p.y / crest;
  if (shape < -0.75) return 0.0;
  // Billows carried outward and up, slowing as they go.
  float age = uCloud.z;
  vec3 n = vec3(p.xz - way * 15.0 * pow(age, 0.72), p.y - 5.0 * age).xzy / 148.0;
  float big = texture(uNoise, n).g;
  float thick = shape + (big - 0.55) * 1.75;
  if (fine && thick > -0.25) thick += (texture(uNoise, n * 3.3 + 0.17).b - 0.5) * 0.55 + (texture(uNoise, n * 8.1).r - 0.5) * 0.2;
  // Thinner toward the rim, so it ends as mist along the ground and not at a line.
  return smoothstep(0.0, 0.42, thick) * uCloud.w * mix(0.22, 1.0, smoothstep(1.15, 0.5, far));
}

/** What the stack left behind it on the way up, drifting: light added, and what is left through it. */
vec4 trail(vec3 eye, vec3 dir, float stopAt, float jitter) {
  if (uTrail < 0.004) return vec4(0.0, 0.0, 0.0, 1.0);
  // The path lies in one plane, so only the stretch of the ray near that plane can meet it.
  const float DEEP = 64.0;
  float a = (-DEEP - eye.z) / dir.z;
  float b = (DEEP - eye.z) / dir.z;
  float t0 = max(min(a, b), 0.0);
  float t1 = min(max(a, b), stopAt);
  if (t1 <= t0) return vec4(0.0, 0.0, 0.0, 1.0);
  const int STEPS = 24;
  float stride = (t1 - t0) / float(STEPS);
  vec3 light = vec3(0.0);
  float through = 1.0;
  for (int k = 0; k < STEPS; k++) {
    vec3 p = eye + dir * (t0 + (float(k) + jitter) * stride);
    if (p.y < 8.0 || p.y > uPathTop) continue;
    vec2 past = texture(uPath, vec2(p.y / uPathTop, 0.5)).rg;
    float age = uClock - past.x;
    if (age <= 0.0) continue;
    float wind = (texture(uNoise, vec3(0.3, p.y / 900.0, 0.6)).r - 0.42) * age * 5.5;
    float radius = 7.0 + 4.6 * pow(age, 0.58);
    vec2 side = vec2(p.x - past.y - wind, p.z);
    float r = length(side) / radius;
    if (r > 1.5) continue;
    vec3 n = vec3(side.x, p.y + 9.0 * age, side.y) / (52.0 + radius * 1.6);
    float rho = smoothstep(0.0, 0.7, 1.0 - r + (texture(uNoise, n).g - 0.52) * 1.5 + (texture(uNoise, n * 3.1).b - 0.5) * 0.5);
    // Thin where the stack went fast and high; gone after a few tens of seconds.
    rho *= exp(-age / 34.0) * smoothstep(0.0, 2.5, age) * mix(1.0, 0.18, smoothstep(200.0, 1150.0, p.y)) * uTrail;
    if (rho < 0.004) continue;
    vec3 to = uLamp - p;
    float d2 = dot(to, to);
    float edge = clamp(0.5 + 0.5 * side.x / radius, 0.0, 1.0);
    vec3 lit = vec3(1.0, 0.66, 0.38) * uLampPower * 0.8 / (1.0 + d2 / 1800.0) + vec3(0.3, 0.42, 0.64) * 0.05 + vec3(0.62, 0.76, 1.0) * (0.05 + 0.5 * smoothstep(400.0, 1300.0, p.y)) * edge;
    float gone = exp(-rho * 0.05 * stride);
    light += through * (1.0 - gone) * lit;
    through *= gone;
  }
  return vec4(light, through);
}

/** The cone of cloud at the speed of sound, and the glow ahead of the base in the fall. */
vec4 airGlow(vec3 eye, vec3 dir, float stopAt, float jitter) {
  vec3 light = vec3(0.0);
  float through = 1.0;
  if (uVapour > 0.01) {
    vec3 o = eye - uAirAt;
    float mid = -dot(o, dir);
    float t0 = max(mid - 26.0, 0.0);
    float t1 = min(mid + 26.0, stopAt);
    float stride = (t1 - t0) / 22.0;
    if (stride > 0.0) for (int k = 0; k < 22; k++) {
      vec3 p = o + dir * (t0 + (float(k) + jitter) * stride);
      float back = -dot(p, uAirWay);
      float r = length(p + uAirWay * back);
      if (back < 0.0 || back > 15.0) continue;
      // Opens behind the shock at its angle, and ends as sharply as it began.
      float shell = 4.4 + back * 0.52;
      float rag = texture(uNoise, vec3(p.xz * 0.03, p.y * 0.03 - uTime * 2.0)).r;
      float rho = exp(-pow((r - shell) / (0.8 + back * 0.12), 2.0)) * smoothstep(0.0, 4.0, back) * smoothstep(5.0 + 11.0 * rag, 2.0 + 5.0 * rag, back) * (0.35 + 1.1 * rag);
      float gone = exp(-rho * uVapour * 0.2 * stride);
      light += through * (1.0 - gone) * vec3(0.3, 0.29, 0.32);
      through *= gone;
    }
  }
  if (uHeat > 0.02) {
    vec3 o = eye - uBase;
    float mid = -dot(o, dir);
    float t1 = min(mid + 13.0, stopAt);
    float stride = (t1 - (mid - 13.0)) / 18.0;
    if (stride > 0.0) for (int k = 0; k < 18; k++) {
      vec3 p = o + dir * (mid - 13.0 + (float(k) + jitter) * stride);
      float ahead = dot(p, uAirWay);
      float r = length(p - uAirWay * ahead);
      // A bow shock stands off the blunt base and is swept back round it.
      float d = ahead + r * r * 0.07 - 2.2;
      float glow = exp(-pow(d / 2.1, 2.0)) * exp(-r * r / 26.0) + 0.22 * exp(-pow((r - 5.2) / 1.6, 2.0)) * exp(min(ahead, 0.0) / 7.0) * smoothstep(3.0, -1.0, ahead);
      light += through * vec3(1.0, 0.46, 0.22) * glow * uHeat * 0.042 * stride;
    }
  }
  return vec4(light, through);
}

void main() {
  float jitter = dither(gl_FragCoord.xy);
  vec3 eye = uEye;
  vec3 dir = rayAt(vUv);
  float depth = texture(uDepth, vUv).r;
  float stopAt = depth >= 1.0 ? 1e9 : distance(worldAt(vUv, depth), eye);

  vec4 first = jet(0, eye, dir, stopAt, jitter);
  vec4 second = jet(1, eye, dir, stopAt, jitter);

  vec3 light = vec3(0.0);
  float through = 1.0;
  float throughFirst = 1.0;
  float throughSecond = 1.0;

  if (uCloud.w > 0.004) {
    vec3 lo = vec3(uCloud.x - uCloudSize.x * 1.25, 0.0, uCloud.y - uCloudSize.x * 1.25);
    vec3 hi = vec3(uCloud.x + uCloudSize.x * 1.25, uCloudSize.y * 2.3, uCloud.y + uCloudSize.x * 1.25);
    vec3 a = (lo - eye) / dir;
    vec3 b = (hi - eye) / dir;
    vec3 n = min(a, b);
    vec3 f = max(a, b);
    float t0 = max(max(n.x, n.y), max(n.z, 0.0));
    float t1 = min(min(f.x, f.y), min(f.z, stopAt));
    if (t1 > t0) {
      const int STEPS = 44;
      float stride = (t1 - t0) / float(STEPS);
      for (int k = 0; k < STEPS; k++) {
        float t = t0 + (float(k) + jitter) * stride;
        if (t < first.w) throughFirst = through;
        if (t < second.w) throughSecond = through;
        vec3 p = eye + dir * t;
        float rho = cloudAt(p, true);
        if (rho < 0.01) continue;
        vec3 to = uLamp - p;
        float d2 = dot(to, to);
        float d = sqrt(d2);
        to /= d;
        // Light from the flame, dimmed by the cloud it comes through, plus what scatters round.
        float between = cloudAt(p + to * 7.0, false) + 1.6 * cloudAt(p + to * 20.0, false);
        float direct = exp(-between * 1.5) + 0.16 * exp(-between * 0.32);
        vec3 warm = mix(vec3(0.86, 0.62, 0.48), vec3(1.0, 0.84, 0.66), exp(-d / 60.0));
        vec3 lit = warm * uLampPower * direct / (1.0 + d2 / 1500.0);
        // The night's own light: a little from above, a little from the glow along the horizon.
        float open = exp(-cloudAt(p + vec3(3.0, 16.0, 4.0), false) * 1.7);
        lit += vec3(0.3, 0.42, 0.64) * 0.075 * (0.25 + open);
        float gone = exp(-rho * 0.085 * stride);
        light += through * (1.0 - gone) * lit;
        through *= gone;
        if (through < 0.012) break;
      }
      if (first.w > t1) throughFirst = through;
      if (second.w > t1) throughSecond = through;
    }
  }
  light += first.rgb * throughFirst + second.rgb * throughSecond;
  light += (jet(2, eye, dir, stopAt, jitter).rgb + jet(3, eye, dir, stopAt, jitter).rgb) * through;
  vec4 left = trail(eye, dir, stopAt, jitter);
  // The flame burns in front of what it leaves behind.
  float flame = clamp(max(first.r, second.r) * 0.6, 0.0, 1.0);
  light += left.rgb * through * (1.0 - flame);
  through *= mix(left.a, 1.0, flame);
  vec4 air = airGlow(eye, dir, stopAt, jitter);
  light = light * air.a + air.rgb;
  through *= air.a;
  outColor = vec4(light, through);
}`

/**
 * The way up, by height: when the end of the flame passed each height and how far downrange. What
 * hangs in the air there is as old as that.
 */
const TAIL = 105
export function createPath() {
  const SIZE = 512
  const data = new Uint16Array(SIZE * 4)
  const tail = (T: number) => {
    const tilt = attitude(T)
    return { x: downrange(T) - Math.sin(tilt) * TAIL, y: lift(altitude(T)) + MOUNT_HEIGHT - Math.cos(tilt) * TAIL }
  }
  const top = tail(EVENT.staging).y
  let T = 0
  for (let i = 0; i < SIZE; i++) {
    const y = (i / (SIZE - 1)) * top
    while (T < EVENT.staging && tail(T).y < y) T += 0.02
    data[i * 4] = THREE.DataUtils.toHalfFloat(T)
    data[i * 4 + 1] = THREE.DataUtils.toHalfFloat(tail(T).x)
  }
  const texture = new THREE.DataTexture(data, SIZE, 1, THREE.RGBAFormat, THREE.HalfFloatType)
  texture.minFilter = texture.magFilter = THREE.LinearFilter
  texture.needsUpdate = true
  return { texture, top }
}

export function createVolumeMaterial(noise: THREE.Texture, depth: THREE.Texture, path: ReturnType<typeof createPath>) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: SCREEN_VERTEX,
    fragmentShader: FRAGMENT,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uUnproject: { value: new THREE.Matrix4() },
      uEye: { value: new THREE.Vector3() },
      uDepth: { value: depth },
      uNoise: { value: noise },
      uTime: { value: 0 },
      uJet: { value: Array.from({ length: 4 }, () => new THREE.Vector3()) },
      uJetWay: { value: Array.from({ length: 4 }, () => new THREE.Vector3(0, -1, 0)) },
      uJetShape: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) },
      uJetFlare: { value: [0, 0, -1, -1] },
      uCloud: { value: new THREE.Vector4() },
      uCloudSize: { value: new THREE.Vector2(1, 1) },
      uLamp: { value: new THREE.Vector3() },
      uLampPower: { value: 0 },
      uPath: { value: path.texture },
      uPathTop: { value: path.top },
      uClock: { value: 0 },
      uTrail: { value: 0 },
      uAirAt: { value: new THREE.Vector3() },
      uAirWay: { value: new THREE.Vector3(0, 1, 0) },
      uVapour: { value: 0 },
      uBase: { value: new THREE.Vector3() },
      uHeat: { value: 0 },
      uSun: { value: 0 },
    },
  })
}
