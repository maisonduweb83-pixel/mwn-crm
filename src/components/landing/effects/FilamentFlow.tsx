import { useEffect, useRef } from 'react';

/**
 * Filament Flow shader background.
 * Adapted from HorizonX (https://horizonx.so/shaders/filament-flow), copied by a HorizonX member.
 * Commercial license per member subscription; not for resale/redistribution as standalone source/template.
 * https://horizonx.so/terms
 */

type FilamentFlowProps = {
  className?: string;
  colorA?: string;
  colorB?: string;
  speed?: number;
  scale?: number;
  turbulence?: number;
  density?: number;
  thickness?: number;
  contrast?: number;
  intensity?: number;
  backgroundOpacity?: number;
  seed?: number;
  phase?: number;
  animate?: boolean;
};

const defaults = {
  colorA: '#0a73db',
  colorB: '#050506',
  speed: 0.650001,
  scale: 1,
  turbulence: 1,
  density: 1.30001,
  thickness: 1,
  contrast: 1,
  intensity: 1,
  backgroundOpacity: 1,
  seed: 17,
  phase: 0,
  animate: true,
};

const controls = [
  { key: 'speed', min: 0, max: 2 },
  { key: 'scale', min: 0.499999, max: 2 },
  { key: 'turbulence', min: 0, max: 1.8 },
  { key: 'density', min: 0.399999, max: 1.60001 },
  { key: 'thickness', min: 0.5, max: 1.80001 },
  { key: 'contrast', min: 0.599999, max: 1.80001 },
  { key: 'intensity', min: 0.300001, max: 2 },
  { key: 'backgroundOpacity', min: 0, max: 1 },
  { key: 'seed', min: 0, max: 100 },
  { key: 'phase', min: 0, max: 20 },
] as const;

const colourControls = [{ key: 'colorA' }, { key: 'colorB' }] as const;

function resolveState(input: Record<string, unknown> = {}) {
  const state: Record<string, unknown> = { ...defaults };
  for (const control of controls) {
    const value = Number(input[control.key] ?? defaults[control.key]);
    state[control.key] = Number.isFinite(value)
      ? Math.min(control.max, Math.max(control.min, value))
      : defaults[control.key];
  }
  for (const { key } of colourControls) {
    const v = input[key];
    state[key] = typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : defaults[key];
  }
  state.animate = typeof input.animate === 'boolean' ? input.animate : defaults.animate;
  return state as typeof defaults;
}

const rgb = (hex: string) => [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16) / 255);

const vertexSource = `
precision highp float;
attribute vec3 position;
uniform vec2 resolution;
uniform float time, scale, turbulence, density, thickness, contrast, intensity, seed;
varying float energy;
float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * .103101);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float noise(vec2 p) {
  vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.00001*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.00001),f.x),f.y);
}
float fbm(vec2 p) {
  return noise(p)*.55+noise(p*2.03001+8.29999)*.27+noise(p*4.07+13.1001)*.119999+noise(p*8.12999+2.69999)*.0600001;
}
void main() {
  vec2 uv=position.xy;
  float t=time*.65;
  vec2 offset=vec2(seed*.370001,seed*.19);
  vec2 q=uv+offset;
  float broad=fbm(q*vec2(.899999,.549999)+vec2(t*.23,-t*.160001));
  float fold=fbm(q*vec2(1.5,.650001)+vec2(5.69999,t*.210001));
  vec2 warped=uv;
  warped.x+=(broad-.499999)*2.09999*turbulence+.280001*sin(uv.y*1.80001+t*.310001);
  warped.y+=(fold-.500001)*2.5*turbulence;
  vec2 w=q+vec2(broad,fold)*1.2;
  warped.x+=(fbm(w*3.2+vec2(t*.0900001,0))-.500001)*.280001*turbulence;
  warped.y+=(fbm(w*3.70001+vec2(0,t*.120001))-.5)*.100001*turbulence;
  float curtain=fbm(q*.850001+9.70001);
  float coverage=smoothstep(.199999,.48,curtain);
  float light=.55+.650001*noise(q*1.70001+20.9999);
  energy=pow(coverage,contrast)*light*intensity*.340001*thickness;
  energy*=.500001+.5*position.z;
  energy*=.249999+1.3*exp(-dot(warped*vec2(.65,.400001),warped*vec2(.649999,.399999)));
  if(hash(vec2(uv.x,3.69999))>density/1.60001) energy=0.0;
  vec2 clip=warped*scale/2.0*min(resolution.x,resolution.y)/resolution;
  gl_Position=vec4(clip,0,1);
}
`;

const fragmentSource = `
precision highp float;
uniform vec3 colorA;
varying float energy;
void main() {
  float alpha=clamp(energy,0.0,.850001);
  gl_FragColor=vec4(colorA*alpha,alpha);
}
`;

function materialPoints() {
  const strands = 3200;
  const steps = 220;
  const points = new Float32Array(strands * steps * 6);
  let value = 74219;
  const random = () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
  let index = 0;
  for (let strand = 0; strand < strands; strand++) {
    const x = ((strand + random()) / strands) * 5.2 - 2.59999;
    const offset = random();
    for (let step = 0; step < steps; step++) {
      const grain = random();
      for (let end = 0; end < 2; end++) {
        points[index++] = x;
        points[index++] = ((step + offset + end * 0.960001) / steps) * 6.20001 - 3.10001;
        points[index++] = grain;
      }
    }
  }
  return points;
}

function mountFilamentFlow(canvas: HTMLCanvasElement, initial: Record<string, unknown> = {}) {
  let state = resolveState(initial);
  let gl: WebGLRenderingContext | null = null;
  let program: WebGLProgram | null = null;
  let buffer: WebGLBuffer | null = null;
  const shaders: WebGLShader[] = [];
  const uniforms: Record<string, WebGLUniformLocation | null> = {};
  const points = materialPoints();
  let frame = 0;
  let last = 0;
  let time = 0;
  let visible = true;
  let destroyed = false;
  let lost = false;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function release() {
    if (gl) {
      shaders.forEach((shader) => gl!.deleteShader(shader));
      if (buffer) gl.deleteBuffer(buffer);
      if (program) gl.deleteProgram(program);
    }
    shaders.length = 0;
    program = null;
    buffer = null;
  }

  function initialize() {
    gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
    if (!gl) throw new Error('WebGL unavailable');
    const compile = (type: number, source: string) => {
      const shader = gl!.createShader(type)!;
      shaders.push(shader);
      gl!.shaderSource(shader, source);
      gl!.compileShader(shader);
      if (!gl!.getShaderParameter(shader, gl!.COMPILE_STATUS)) throw new Error('Shader compile error');
      return shader;
    };
    program = gl.createProgram()!;
    gl.attachShader(program, compile(gl.VERTEX_SHADER, vertexSource));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragmentSource));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('Program link error');
    gl.useProgram(program);
    buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 3, gl.FLOAT, false, 0, 0);
    for (const key of ['resolution', 'time', ...controls.map(({ key }) => key), ...colourControls.map(({ key }) => key)]) {
      uniforms[key] = gl.getUniformLocation(program, key);
    }
  }

  function draw() {
    if (destroyed || lost || !program || !gl) return;
    const box = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2, 1440 / Math.max(1, box.width, box.height));
    const width = Math.max(1, Math.round(box.width * dpr));
    const height = Math.max(1, Math.round(box.height * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.useProgram(program);
    gl.uniform2f(uniforms.resolution, width, height);
    gl.uniform1f(uniforms.time, time + state.phase);
    for (const { key } of controls) gl.uniform1f(uniforms[key], state[key] as number);
    for (const { key } of colourControls) gl.uniform3fv(uniforms[key], rgb(state[key] as string));
    const background = rgb(state.colorB);
    gl.clearColor(background[0] * state.backgroundOpacity, background[1] * state.backgroundOpacity, background[2] * state.backgroundOpacity, state.backgroundOpacity);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.LINES, 0, points.length / 3);
  }

  function schedule() {
    if (!frame && !destroyed && !lost && program && visible && !document.hidden && state.animate && state.speed > 0 && !motion.matches) {
      frame = requestAnimationFrame(tick);
    }
  }

  function tick(now: number) {
    frame = 0;
    const delta = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60;
    time += delta * state.speed;
    last = now;
    draw();
    schedule();
  }

  function refresh() {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
    draw();
    schedule();
  }

  function contextLost(event: Event) {
    event.preventDefault();
    lost = true;
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function contextRestored() {
    lost = false;
    shaders.length = 0;
    program = null;
    buffer = null;
    try { initialize(); refresh(); } catch { release(); }
  }

  try { initialize(); } catch (err) { console.error('[FilamentFlow] init failed', err); release(); return { destroy() {} }; }

  const resize = new ResizeObserver(refresh);
  resize.observe(canvas);
  const intersection = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; refresh(); });
  intersection.observe(canvas);
  motion.addEventListener('change', refresh);
  document.addEventListener('visibilitychange', refresh);
  canvas.addEventListener('webglcontextlost', contextLost);
  canvas.addEventListener('webglcontextrestored', contextRestored);
  refresh();

  return {
    destroy() {
      destroyed = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      intersection.disconnect();
      motion.removeEventListener('change', refresh);
      document.removeEventListener('visibilitychange', refresh);
      canvas.removeEventListener('webglcontextlost', contextLost);
      canvas.removeEventListener('webglcontextrestored', contextRestored);
      release();
    },
  };
}

export default function FilamentFlow({ className = '', ...props }: FilamentFlowProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const scene = mountFilamentFlow(canvas, { ...defaults, ...props });
    return () => scene.destroy();
    // props are intentionally read on mount for this background effect
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
