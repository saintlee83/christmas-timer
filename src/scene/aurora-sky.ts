import * as THREE from "three";

export interface AuroraSkyHandle {
  group: THREE.Group;
  update: (elapsed: number) => void;
  setAuroraColors: (primaryHex: string, secondaryHex: string) => void;
  dispose: () => void;
}

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  varying float vMoonOffset;
  void main() {
    vec4 worldPos = vec4(position + cameraPosition, 1.0);
    vWorldDir = normalize(position);
    vMoonOffset = min(0.34, 0.64 / projectionMatrix[0][0]);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uAuroraPrimary;
  uniform vec3 uAuroraSecondary;

  varying vec3 vWorldDir;
  varying float vMoonOffset;

  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float hash3(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += amp * noise2(p);
      p = rot * p * 2.04;
      amp *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y, -0.2, 1.0);

    // Rich winter midnight gradient
    vec3 zenith = vec3(0.003, 0.007, 0.032);
    vec3 midSky = vec3(0.018, 0.035, 0.123);
    vec3 horizon = vec3(0.185, 0.155, 0.32);
    vec3 sky = mix(horizon, midSky, smoothstep(0.02, 0.21, h));
    sky = mix(sky, zenith, smoothstep(0.16, 0.39, h));

    // Crisp multi-tier twinkling starfield above the horizon
    if (h > 0.01) {
      vec3 starGrid = floor(dir * 260.0);
      float s1 = hash3(starGrid);
      if (s1 > 0.992) {
        vec3 cellCenter = normalize(starGrid + 0.5);
        float dist = length(dir - cellCenter) * 260.0;
        float twinkle = 0.65 + 0.35 * sin(uTime * (1.8 + s1 * 4.5) + s1 * 62.0);
        float starMask = (1.0 - smoothstep(0.03, 0.42, dist)) * smoothstep(0.01, 0.14, h);
        vec3 starTint = mix(vec3(0.78, 0.88, 1.0), vec3(1.0, 0.92, 0.78), fract(s1 * 37.0));
        sky += starTint * starMask * twinkle * 1.45;
      }

      // Secondary dense faint stars
      vec3 fineGrid = floor(dir * 480.0);
      float s2 = hash3(fineGrid);
      if (s2 > 0.9955) {
        float twinkle2 = 0.5 + 0.5 * sin(uTime * 1.2 + s2 * 90.0);
        float point = length(fract(dir * 480.0) - 0.5);
        sky += vec3(0.65, 0.78, 0.96) * (1.0 - smoothstep(0.1, 0.52, point)) * twinkle2 * smoothstep(0.02, 0.25, h);
      }
    }

    // Layered light curtains, anchored to the horizon as the viewer rotates.
    float az = atan(dir.x, -dir.z);
    float t = uTime * 0.045;
    float fold = fbm(vec2(az * 5.0 + t, 2.0 - t));
    float arc = 0.165 + 0.055 * sin(az * 6.0 + t) + 0.08 * (fold - 0.5);
    float rays = noise2(vec2(az * 180.0 + h * 18.0, t));
    float veil = 0.42 + 0.4 * fold + 0.18 * rays;
    for (int i = 0; i < 2; i++) {
      float dy = h - arc;
      float ribbon = smoothstep(-0.035, 0.016, dy) * exp(-max(0.0, dy) * 15.0);
      vec3 tint = mix(uAuroraPrimary, uAuroraSecondary, smoothstep(0.0, 0.105, dy));
      sky += tint * ribbon * veil * 0.36;
      arc += 0.07 + 0.035 * sin(az * 9.0 - t);
      veil *= 0.48;
    }

    // A warm moon with a cool halo.
    vec3 moonDir = normalize(vec3(-vMoonOffset, 0.24, -1.0));
    float d = length(dir - moonDir);
    float disc = 1.0 - smoothstep(0.031, 0.033, d);
    sky += vec3(0.46, 0.66, 1.0) * (0.25 * exp(-15.0*d) + 0.55 * exp(-42.0*d));
    sky = mix(sky, vec3(1.65, 1.35, 0.95) * (0.8 + 0.35 * noise2(dir.xy * 135.0)), disc);

    gl_FragColor = vec4(sky, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/**
 * Builds the custom aurora sky dome and distant snow-capped alpine mountain ring.
 */
export function createAuroraSky(): AuroraSkyHandle {
  const group = new THREE.Group();

  const uniforms = {
    uTime: { value: 0 },
    uAuroraPrimary: { value: new THREE.Color("#2dd4bf") },
    uAuroraSecondary: { value: new THREE.Color("#60a5fa") },
  };

  const targetPrimary = new THREE.Color("#2dd4bf");
  const targetSecondary = new THREE.Color("#60a5fa");

  const skyGeo = new THREE.SphereGeometry(92, 48, 32);
  const skyMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: SKY_VERTEX_SHADER,
    fragmentShader: SKY_FRAGMENT_SHADER,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyMesh);

  // Distant snow-capped alpine mountain ridge encircling the clearing
  const ridgeSegments = 220;
  const ridgeGeo = new THREE.CylinderGeometry(52, 60, 18, ridgeSegments, 10, true);
  const pos = ridgeGeo.attributes.position;
  const ridgeColors = new Float32Array(pos.count * 3);
  const cBase = new THREE.Color("#13243b");
  const cMid = new THREE.Color("#264263");
  const cPeakSnow = new THREE.Color("#8fb0d3");
  const tmpRidgeCol = new THREE.Color();

  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const angle = Math.atan2(z, x);
    const tHeight = THREE.MathUtils.clamp((y + 9) / 18, 0, 1);

    const ridgeProfile =
      Math.sin(angle * 5.0 + 0.4) * 3.2 +
      Math.cos(angle * 11.0 + 1.2) * 2.1 +
      Math.sin(angle * 19.0 + 2.3) * 1.15 +
      Math.cos(angle * 31.0) * 0.55;

    const peakTop = 6.2 + ridgeProfile;
    const newY = THREE.MathUtils.lerp(-2.5, peakTop, tHeight);
    // Subtle jagged radial crags near upper peaks
    const crag = Math.sin(angle * 23.0 + tHeight * 6.0) * 1.1 * tHeight;
    const scaleR = 1 + crag * 0.03;
    pos.setXYZ(i, x * scaleR, newY, z * scaleR);

    const snowLine = THREE.MathUtils.smoothstep(
      tHeight + Math.sin(angle * 13.0) * 0.08,
      0.46,
      0.88
    );
    tmpRidgeCol.copy(cBase).lerp(cMid, THREE.MathUtils.smoothstep(tHeight, 0.15, 0.55));
    tmpRidgeCol.lerp(cPeakSnow, snowLine * 0.78);
    ridgeColors[i * 3] = tmpRidgeCol.r;
    ridgeColors[i * 3 + 1] = tmpRidgeCol.g;
    ridgeColors[i * 3 + 2] = tmpRidgeCol.b;
  }
  ridgeGeo.setAttribute("color", new THREE.BufferAttribute(ridgeColors, 3));
  ridgeGeo.computeVertexNormals();

  const ridgeMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const ridgeMesh = new THREE.Mesh(ridgeGeo, ridgeMat);
  group.add(ridgeMesh);

  return {
    group,
    update(elapsed: number) {
      uniforms.uTime.value = elapsed;
      uniforms.uAuroraPrimary.value.lerp(targetPrimary, 0.04);
      uniforms.uAuroraSecondary.value.lerp(targetSecondary, 0.04);
    },
    setAuroraColors(primaryHex: string, secondaryHex: string) {
      targetPrimary.set(primaryHex);
      targetSecondary.set(secondaryHex);
    },
    dispose() {
      skyGeo.dispose();
      skyMat.dispose();
      ridgeGeo.dispose();
      ridgeMat.dispose();
    },
  };
}
