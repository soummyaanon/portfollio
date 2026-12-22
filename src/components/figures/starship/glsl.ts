/** Shared by every full-screen pass here: a triangle-strip quad's vertex shader. */
export const SCREEN_VERTEX = /* glsl */ `
out vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 1.0, 1.0);
}`

/** The ray through a pixel, from the inverse of the camera's view-projection. */
export const RAY = /* glsl */ `
uniform mat4 uUnproject;
uniform vec3 uEye;
vec3 worldAt(vec2 uv, float depth) {
  vec4 p = uUnproject * vec4(vec3(uv, depth) * 2.0 - 1.0, 1.0);
  return p.xyz / p.w;
}
vec3 rayAt(vec2 uv) { return normalize(worldAt(uv, 0.5) - uEye); }`
