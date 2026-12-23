/* shared by vantage and the visitors' page (front.html) */
'use strict';
/* ================= isoline wallpaper =================
   hairline contours of a slowly warping noise field, tinted by the accent */
const WALL = (() => {
  let cv, gl, prog, raf = 0, on = false, anim = true, col = [139, 233, 253], two = null, pale = false, t0 = performance.now(), last = 0, uRes, uTime, uA, uB, uBg;
  const FS = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform vec3 uA; uniform vec3 uB; uniform vec3 uBg;
out vec4 o;
float hs(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  return mix(mix(hs(i), hs(i + vec2(1, 0)), u.x), mix(hs(i + vec2(0, 1)), hs(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p) { float v = 0., a = .5; mat2 m = mat2(.8, .6, -.6, .8);
  for (int i = 0; i < 5; i++) { v += a * ns(p); p = m * p * 2.03; a *= .5; } return v; }
void main() {
  vec2 uv = (gl_FragCoord.xy - .5 * uRes) / uRes.y;
  float t = uTime * .018;
  vec2 q = vec2(fbm(uv * 1.3 + vec2(t, -t * .7)), fbm(uv * 1.3 + vec2(5.2 - t * .8, 1.3 + t)));
  float f = fbm(uv * 1.05 + q * 1.4);
  float lv = f * 13.;
  float g = min(fract(lv), 1. - fract(lv));
  float w = fwidth(lv);
  float line = 1. - smoothstep(0., w * 1.6, g);
  float glow = (1. - smoothstep(0., w * 7., g)) * .35;
  float fade = smoothstep(.32, .78, fbm(uv * .55 + vec2(-t * .5, t * .4) + 11.));
  float pulse = .55 + .45 * sin(lv * .9 - uTime * .35);
  vec3 c = mix(uA, uB, smoothstep(.3, .7, q.x));
  float vig = 1. - .55 * dot(uv * .9, uv * .9);
  o = vec4(uBg + (c - uBg) * (line + glow) * (.25 + .75 * fade) * pulse * vig * (uBg.x > .5 ? .5 : .95), 1.);
}`;
  const VS = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;
  function init() {
    if (gl !== undefined) return !!gl;
    cv = document.createElement('canvas');
    gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' }) || null;
    if (!gl) return false;
    const sh = (type, src) => { const x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); return x; };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { gl = null; return false; }
    gl.useProgram(prog);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    [uRes, uTime, uA, uB, uBg] = ['uRes', 'uTime', 'uA', 'uB', 'uBg'].map(n => gl.getUniformLocation(prog, n));
    return true;
  }
  function size() {
    if (!cv) return;
    const s = 0.6, w = Math.max(1, Math.round(cv.clientWidth * s)), hh = Math.max(1, Math.round(cv.clientHeight * s));
    if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; }
  }
  function draw(now) {
    size();
    gl.viewport(0, 0, cv.width, cv.height);
    gl.uniform2f(uRes, cv.width, cv.height);
    gl.uniform1f(uTime, anim ? (now - t0) / 1000 : 40);
    const a = col.map(x => x / 255), b = two ? two.map(x => x / 255) : pale ? [.42, .255, .77] : [0.741, 0.576, 0.976], bg = pale ? [.914, .933, .945] : [0, 0, 0]; // accent → dracula violet, like the site
    gl.uniform3f(uA, ...a); gl.uniform3f(uB, ...b); gl.uniform3f(uBg, ...bg);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function loop(now) {
    raf = 0;
    if (!on || document.hidden) return;
    if (now - last > 40) { last = now; draw(now); }
    if (anim) raf = requestAnimationFrame(loop);
  }
  const kick = () => { if (on && !raf) raf = requestAnimationFrame(loop); };
  document.addEventListener('visibilitychange', kick);
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (on) { last = 0; kick(); } }, 100); });
  return {
    run(yes, motion) {
      on = yes; anim = motion && !matchMedia('(prefers-reduced-motion: reduce)').matches;
      const wall = document.getElementById('wall');
      if (!yes) { if (cv && cv.parentNode) cv.remove(); return; }
      if (!init()) return;
      if (!cv.parentNode) wall.prepend(cv);
      last = 0; kick();
    },
    color(rgb, light, second) { col = rgb; two = second || null; pale = !!light; if (on) { last = 0; kick(); } },
  };
})();
