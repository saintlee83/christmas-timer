import * as THREE from "three";
import { SNOW_CONFIG, type SnowDensityId } from "@/lib/themes";

export interface SnowParticlesHandle {
  group: THREE.Group;
  update: (elapsed: number) => void;
  setDensity: (density: SnowDensityId, qualityRatio: number) => void;
  dispose: () => void;
}

const SNOW_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uWind;
  uniform float uPixelRatio;

  attribute float aSize;
  attribute float aPhase;
  attribute float aDrift;
  attribute float aAlpha;

  varying float vAlpha;

  void main() {
    vec3 pos = position;

    // Continuous seamless wrapping height & lateral gust drift
    float fallRate = (0.78 + aDrift * 0.65) * uSpeed;
    float heightSpan = 19.0;
    pos.y = mod(pos.y - uTime * fallRate, heightSpan) - 0.5;

    float swayX = sin(uTime * (0.6 + aDrift * 0.5) + aPhase) * (0.45 + uWind * 0.45);
    float swayZ = cos(uTime * (0.5 + aDrift * 0.45) + aPhase * 1.3) * (0.35 + uWind * 0.35);
    pos.x = mod(pos.x + swayX + uTime * uWind * 0.85 + 22.0, 44.0) - 22.0;
    pos.z = mod(pos.z + swayZ + 22.0, 44.0) - 22.0;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float dist = max(1.0, -mvPosition.z);
    gl_PointSize = clamp((aSize * uPixelRatio * 130.0) / dist, 1.5, 22.0);

    float heightFade = smoothstep(-0.4, 1.6, pos.y) * smoothstep(18.5, 14.0, pos.y);
    vAlpha = aAlpha * heightFade * smoothstep(38.0, 10.0, dist);
  }
`;

const SNOW_FRAGMENT_SHADER = /* glsl */ `
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;

    // Soft circular bokeh crystal falloff
    float soft = smoothstep(0.5, 0.08, d);
    float core = smoothstep(0.22, 0.0, d) * 0.35;
    vec3 col = vec3(0.92, 0.96, 1.0);
    gl_FragColor = vec4(col, (soft * 0.72 + core) * vAlpha);
  }
`;

const EMBER_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;

  attribute float aPhase;
  attribute float aSize;

  varying float vAlpha;

  void main() {
    vec3 pos = position;
    pos.y = mod(pos.y + uTime * 0.24, 6.2) + 0.3;
    pos.x += sin(uTime * 0.7 + aPhase) * 0.38;
    pos.z += cos(uTime * 0.65 + aPhase * 1.4) * 0.38;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = clamp((aSize * uPixelRatio * 110.0) / max(1.0, -mvPosition.z), 2.0, 18.0);

    float shimmer = 0.45 + 0.55 * sin(uTime * 2.4 + aPhase * 3.0);
    float verticalMask = smoothstep(0.3, 1.4, pos.y) * smoothstep(6.5, 4.4, pos.y);
    vAlpha = shimmer * verticalMask * 0.85;
  }
`;

const EMBER_FRAGMENT_SHADER = /* glsl */ `
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv);
    if (d > 0.5) discard;
    float glow = pow(1.0 - d * 2.0, 2.2);
    gl_FragColor = vec4(vec3(1.0, 0.82, 0.42) * 1.35, glow * vAlpha);
  }
`;

export function createSnowParticles(maxFlakes = 3400): SnowParticlesHandle {
  const group = new THREE.Group();

  const snowGeo = new THREE.BufferGeometry();
  const positions = new Float32Array(maxFlakes * 3);
  const sizes = new Float32Array(maxFlakes);
  const phases = new Float32Array(maxFlakes);
  const drifts = new Float32Array(maxFlakes);
  const alphas = new Float32Array(maxFlakes);

  for (let i = 0; i < maxFlakes; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * 44;
    positions[i * 3 + 1] = Math.random() * 19;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 44;
    sizes[i] = 0.25 + Math.pow(Math.random(), 1.8) * 0.68;
    phases[i] = Math.random() * Math.PI * 2;
    drifts[i] = Math.random();
    alphas[i] = 0.42 + Math.random() * 0.55;
  }

  snowGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  snowGeo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  snowGeo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
  snowGeo.setAttribute("aDrift", new THREE.BufferAttribute(drifts, 1));
  snowGeo.setAttribute("aAlpha", new THREE.BufferAttribute(alphas, 1));

  const snowUniforms = {
    uTime: { value: 0 },
    uSpeed: { value: 1.0 },
    uWind: { value: 1.0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
  };

  const snowMat = new THREE.ShaderMaterial({
    uniforms: snowUniforms,
    vertexShader: SNOW_VERTEX_SHADER,
    fragmentShader: SNOW_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });

  const snowPoints = new THREE.Points(snowGeo, snowMat);
  snowPoints.frustumCulled = false;
  group.add(snowPoints);

  // Warm floating firefly/magic embers around the hero tree
  const emberCount = 150;
  const emberGeo = new THREE.BufferGeometry();
  const emberPos = new Float32Array(emberCount * 3);
  const emberPhases = new Float32Array(emberCount);
  const emberSizes = new Float32Array(emberCount);

  for (let i = 0; i < emberCount; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const radius = 1.2 + Math.random() * 3.4;
    emberPos[i * 3] = Math.cos(angle) * radius;
    emberPos[i * 3 + 1] = Math.random() * 6.0;
    emberPos[i * 3 + 2] = Math.sin(angle) * radius;
    emberPhases[i] = Math.random() * Math.PI * 2;
    emberSizes[i] = 0.28 + Math.random() * 0.42;
  }
  emberGeo.setAttribute("position", new THREE.BufferAttribute(emberPos, 3));
  emberGeo.setAttribute("aPhase", new THREE.BufferAttribute(emberPhases, 1));
  emberGeo.setAttribute("aSize", new THREE.BufferAttribute(emberSizes, 1));

  const emberUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: snowUniforms.uPixelRatio.value },
  };
  const emberMat = new THREE.ShaderMaterial({
    uniforms: emberUniforms,
    vertexShader: EMBER_VERTEX_SHADER,
    fragmentShader: EMBER_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const emberPoints = new THREE.Points(emberGeo, emberMat);
  emberPoints.frustumCulled = false;
  group.add(emberPoints);

  return {
    group,
    update(elapsed: number) {
      snowUniforms.uTime.value = elapsed;
      emberUniforms.uTime.value = elapsed;
    },
    setDensity(density: SnowDensityId, qualityRatio: number) {
      const cfg = SNOW_CONFIG[density];
      const count = Math.max(120, Math.floor(maxFlakes * cfg.ratio * qualityRatio));
      snowGeo.setDrawRange(0, count);
      snowUniforms.uSpeed.value = cfg.speedMultiplier;
      snowUniforms.uWind.value = cfg.windMultiplier;
    },
    dispose() {
      snowGeo.dispose();
      snowMat.dispose();
      emberGeo.dispose();
      emberMat.dispose();
    },
  };
}
