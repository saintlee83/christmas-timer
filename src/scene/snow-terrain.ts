import * as THREE from "three";

export interface SnowTerrainHandle {
  group: THREE.Group;
  update: (elapsed: number) => void;
  setLanternTint: (hex: string) => void;
  dispose: () => void;
}

/**
 * Deterministic snow terrain height query so props sit flush on snowdrifts.
 */
export function getSnowHeightAt(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  const plateauMask = THREE.MathUtils.smoothstep(dist, 2.5, 6.2);

  const gentlePillow =
    Math.sin(x * 0.24) * Math.cos(z * 0.21) * 0.42 +
    Math.sin(x * 0.11 + z * 0.14) * 0.55 +
    Math.cos(dist * 0.28 - 0.6) * 0.24;

  // Shallow basin on the front-right for the frozen mirror pond
  const pondDist = Math.hypot((x - 4.1) * 0.72, (z - 2.35) * 1.12);
  const pondDip = (1 - THREE.MathUtils.smoothstep(pondDist, 1.35, 2.8)) * -0.18;

  // Soft mound right underneath the tree stand
  const centerMound = (1 - THREE.MathUtils.smoothstep(dist, 0.4, 2.2)) * 0.08;

  return centerMound + gentlePillow * plateauMask + pondDip;
}

function createSnowCrystalMaterial(): {
  material: THREE.MeshStandardMaterial;
  uniforms: { uTime: { value: number } };
} {
  const uniforms = { uTime: { value: 0 } };
  const material = new THREE.MeshStandardMaterial({
    color: "#dce8f6",
    roughness: 0.82,
    metalness: 0.04,
    vertexColors: true,
    envMapIntensity: 0.65,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vSnowWorldPos;`
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        vSnowWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform float uTime;
        varying vec3 vSnowWorldPos;
        float snowHash(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }`
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        vec3 viewDirSnow = normalize(vViewPosition);
        vec3 crystalCell = floor(vSnowWorldPos * 22.0);
        float cRand = snowHash(crystalCell);
        if (cRand > 0.965) {
          vec3 crystalNormal = normalize(vec3(
            snowHash(crystalCell + 1.3) - 0.5,
            0.75 + snowHash(crystalCell + 2.7) * 0.5,
            snowHash(crystalCell + 4.1) - 0.5
          ));
          float glint = pow(max(dot(crystalNormal, viewDirSnow), 0.0), 28.0);
          float pulse = 0.55 + 0.45 * sin(uTime * 2.2 + cRand * 40.0);
          float nearFade = 1.0 - smoothstep(4.0, 18.0, length(vSnowWorldPos));
          totalEmissiveRadiance += vec3(0.75, 0.88, 1.0) * glint * pulse * nearFade * 0.85;
        }`
      );
  };

  return { material, uniforms };
}

export function createSnowTerrain(glowTexture: THREE.Texture): SnowTerrainHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // 1. Sculpted snow meadow ground
  const groundGeo = new THREE.CircleGeometry(46, 128, 0, Math.PI * 2);
  // CircleGeometry only has outer vertices; use dense PlaneGeometry masked cleanly
  groundGeo.dispose();

  const terrainGeo = new THREE.PlaneGeometry(88, 88, 144, 144);
  terrainGeo.rotateX(-Math.PI / 2);

  const pos = terrainGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cDeepSnow = new THREE.Color("#b8cce3");
  const cBrightSnow = new THREE.Color("#eef5ff");
  const cWarmBounce = new THREE.Color("#e8dec8");
  const tmpColor = new THREE.Color();

  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getSnowHeightAt(x, z);
    pos.setY(i, y);

    const dist = Math.hypot(x, z);
    const warmFactor = Math.max(0, 1 - dist / 5.5);
    const heightTint = THREE.MathUtils.clamp((y + 0.3) / 1.1, 0, 1);

    tmpColor.copy(cDeepSnow).lerp(cBrightSnow, heightTint);
    tmpColor.lerp(cWarmBounce, warmFactor * 0.36);

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }

  terrainGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const { material: snowMat, uniforms: snowUniforms } = createSnowCrystalMaterial();
  const terrainMesh = new THREE.Mesh(terrainGeo, snowMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);
  disposables.push(terrainGeo, snowMat);

  // 2. Frozen mirror ice pond reflecting tree lights & aurora
  const iceGeo = new THREE.CircleGeometry(2.35, 48);
  iceGeo.rotateX(-Math.PI / 2);
  const icePos = iceGeo.attributes.position;
  for (let i = 0; i < icePos.count; i += 1) {
    const x = icePos.getX(i);
    const z = icePos.getZ(i);
    icePos.setX(i, x * 1.32);
    icePos.setZ(i, z * 0.85);
  }
  iceGeo.computeVertexNormals();

  const iceMat = new THREE.MeshPhysicalMaterial({
    color: "#1a3b52",
    roughness: 0.09,
    metalness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    reflectivity: 0.95,
    envMapIntensity: 1.9,
  });
  const iceMesh = new THREE.Mesh(iceGeo, iceMat);
  iceMesh.position.set(4.1, -0.055, 2.35);
  iceMesh.rotation.y = -0.35;
  iceMesh.receiveShadow = true;
  group.add(iceMesh);
  disposables.push(iceGeo, iceMat);

  // 3. Surrounding Nordic forest pines (instanced sculpted snow-frosted spruces)
  const treeCount = 30;
  const trunkGeo = new THREE.CylinderGeometry(0.1, 0.2, 1.4, 8);
  trunkGeo.translate(0, 0.7, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: "#2d1d16", roughness: 0.95 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  trunks.castShadow = true;
  trunks.receiveShadow = true;

  const createFrostedPineTier = (
    radius: number,
    height: number,
    centerY: number,
    lobes: number,
    frostWeight: number
  ): THREE.BufferGeometry => {
    const geo = new THREE.ConeGeometry(radius, height, 28, 5, false);
    const p = geo.attributes.position;
    const cols = new Float32Array(p.count * 3);
    const cDark = new THREE.Color("#0b2620");
    const cPine = new THREE.Color("#174237");
    const cSnow = new THREE.Color("#cfe2f3");
    const tmp = new THREE.Color();

    for (let i = 0; i < p.count; i += 1) {
      const px = p.getX(i);
      const py = p.getY(i);
      const pz = p.getZ(i);
      const r = Math.hypot(px, pz);
      const t = THREE.MathUtils.clamp((height * 0.5 - py) / height, 0, 1);

      if (r > 0.001) {
        const ang = Math.atan2(pz, px);
        const lobe = Math.pow(0.5 + 0.5 * Math.cos(ang * lobes), 1.3);
        const scale = 0.76 + lobe * 0.3;
        p.setXYZ(i, px * scale, py - Math.pow(t, 1.7) * 0.14, pz * scale);

        tmp.copy(cDark).lerp(cPine, t * 0.85);
        const snowAmt =
          THREE.MathUtils.smoothstep(lobe, 0.4, 0.95) *
          THREE.MathUtils.smoothstep(t, 0.2, 0.9) *
          frostWeight;
        tmp.lerp(cSnow, snowAmt);
      } else {
        tmp.copy(cSnow).lerp(cPine, 1 - frostWeight * 0.75);
      }

      cols[i * 3] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;
    }

    geo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    geo.translate(0, centerY, 0);
    geo.computeVertexNormals();
    return geo;
  };

  const tierGeos = [
    createFrostedPineTier(1.42, 2.0, 1.85, 9, 0.48),
    createFrostedPineTier(1.14, 1.8, 2.85, 8, 0.58),
    createFrostedPineTier(0.84, 1.55, 3.75, 7, 0.68),
    createFrostedPineTier(0.52, 1.2, 4.5, 6, 0.78),
  ];

  const forestGreenMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0.02,
  });

  const forestTiers = tierGeos.map((geo) => {
    const inst = new THREE.InstancedMesh(geo, forestGreenMat, treeCount);
    inst.castShadow = true;
    inst.receiveShadow = true;
    return inst;
  });

  const dummy = new THREE.Object3D();
  for (let i = 0; i < treeCount; i += 1) {
    // Deterministic seeded scattering leaving a clear camera corridor in front (+Z)
    const angle = (i / treeCount) * Math.PI * 2 + Math.sin(i * 3.1) * 0.14;
    const frontGap = Math.abs(
      Math.atan2(Math.sin(angle - Math.PI * 0.5), Math.cos(angle - Math.PI * 0.5))
    );
    const radiusBase = frontGap < 0.58 ? 17.5 : 11.2;
    const radius = radiusBase + ((i * 7) % 13) * 1.1;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const y = getSnowHeightAt(x, z) - 0.12;
    const scale = 0.72 + ((i * 17) % 10) * 0.075;

    dummy.position.set(x, y, z);
    dummy.rotation.set(0, (i * 1.73) % (Math.PI * 2), 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();

    trunks.setMatrixAt(i, dummy.matrix);
    forestTiers.forEach((tier) => tier.setMatrixAt(i, dummy.matrix));
  }

  trunks.instanceMatrix.needsUpdate = true;
  forestTiers.forEach((tier) => {
    tier.instanceMatrix.needsUpdate = true;
    group.add(tier);
  });
  group.add(trunks);
  disposables.push(trunkGeo, trunkMat, forestGreenMat, ...tierGeos);

  // 4. Frosted boulders along pond & path
  const rockGeo = new THREE.DodecahedronGeometry(0.45, 1);
  const rockMat = new THREE.MeshStandardMaterial({
    color: "#3f4c5e",
    roughness: 0.9,
    metalness: 0.05,
  });
  const rockPositions: Array<[number, number, number, number]> = [
    [2.3, 1.8, 1.1, 0.2],
    [5.8, 1.6, 0.9, 1.4],
    [5.4, 3.2, 0.7, 2.3],
    [-3.1, -2.5, 1.0, 0.8],
    [-4.3, 1.6, 0.75, 2.1],
  ];
  rockPositions.forEach(([rx, rz, rs, rot]) => {
    const rock = new THREE.Mesh(rockGeo, rockMat);
    rock.position.set(rx, getSnowHeightAt(rx, rz) + 0.05, rz);
    rock.scale.set(rs * 1.25, rs * 0.65, rs);
    rock.rotation.set(0.1, rot, 0.08);
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
  });
  disposables.push(rockGeo, rockMat);

  // 5. Three vintage wrought-iron snow lanterns casting warm pools of amber light
  const postGeo = new THREE.CylinderGeometry(0.04, 0.06, 1.75, 8);
  const capGeo = new THREE.ConeGeometry(0.22, 0.22, 6);
  const glassGeo = new THREE.CylinderGeometry(0.12, 0.09, 0.28, 6);
  const ironMat = new THREE.MeshStandardMaterial({
    color: "#1f242d",
    roughness: 0.5,
    metalness: 0.75,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: "#ffe4b5",
    emissive: new THREE.Color("#ffb74d"),
    emissiveIntensity: 2.3,
    roughness: 0.2,
  });

  const lanternLights: THREE.PointLight[] = [];
  const lanternHalos: THREE.Sprite[] = [];
  const lanternCoords: Array<[number, number]> = [
    [-3.65, 2.75],
    [3.85, -1.85],
    [-1.4, -4.35],
  ];

  lanternCoords.forEach(([lx, lz]) => {
    const ly = getSnowHeightAt(lx, lz);
    const lantern = new THREE.Group();
    lantern.position.set(lx, ly, lz);

    const post = new THREE.Mesh(postGeo, ironMat);
    post.position.y = 0.86;
    post.castShadow = true;
    lantern.add(post);

    const glass = new THREE.Mesh(glassGeo, glassMat);
    glass.position.y = 1.78;
    lantern.add(glass);

    const cap = new THREE.Mesh(capGeo, ironMat);
    cap.position.y = 2.02;
    cap.castShadow = true;
    lantern.add(cap);

    const spriteMat = new THREE.SpriteMaterial({
      map: glowTexture,
      color: "#ffbe6b",
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const halo = new THREE.Sprite(spriteMat);
    halo.position.y = 1.78;
    halo.scale.set(1.45, 1.45, 1);
    lantern.add(halo);
    lanternHalos.push(halo);
    disposables.push(spriteMat);

    const light = new THREE.PointLight("#ffb74d", 2.8, 8.5, 1.7);
    light.position.y = 1.78;
    lantern.add(light);
    lanternLights.push(light);

    group.add(lantern);
  });

  disposables.push(postGeo, capGeo, glassGeo, ironMat, glassMat);

  const targetLanternColor = new THREE.Color("#ffb74d");

  return {
    group,
    update(elapsed: number) {
      snowUniforms.uTime.value = elapsed;
      lanternLights.forEach((light, idx) => {
        const flicker =
          1 +
          Math.sin(elapsed * 3.1 + idx * 2.1) * 0.06 +
          Math.sin(elapsed * 7.3 + idx * 0.8) * 0.03;
        light.intensity = 2.75 * flicker;
        light.color.lerp(targetLanternColor, 0.05);
      });
      lanternHalos.forEach((halo, idx) => {
        const s = 1.42 + Math.sin(elapsed * 2.4 + idx * 1.9) * 0.08;
        halo.scale.set(s, s, 1);
      });
    },
    setLanternTint(hex: string) {
      targetLanternColor.set(hex);
      glassMat.emissive.set(hex);
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
