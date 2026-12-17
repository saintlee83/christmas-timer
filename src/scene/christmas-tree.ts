import * as THREE from "three";
import { LIGHT_PALETTES, type LightPaletteConfig } from "@/lib/themes";
import { getSnowHeightAt } from "./snow-terrain";

export interface ChristmasTreeHandle {
  group: THREE.Group;
  starWorldPosition: THREE.Vector3;
  getEnvelopeRadiusAt: (y: number) => number;
  update: (elapsed: number, isCelebration: boolean) => void;
  setPalette: (palette: LightPaletteConfig) => void;
  triggerStarPulse: (strength?: number) => void;
  dispose: () => void;
}

interface BulbMeta {
  yNorm: number;
  phase: number;
  speed: number;
  slot: number;
}

interface OrnamentMeta {
  slot: number;
  baseScale: number;
  phase: number;
}

/**
 * Generates an organic fluted evergreen bough tier with branch sag and frost tips.
 */
function createBoughTierGeometry(
  radius: number,
  height: number,
  lobeCount: number,
  tierIndex: number
): THREE.BufferGeometry {
  const geo = new THREE.ConeGeometry(radius, height, 60, 10, false);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const cInner = new THREE.Color("#072219");
  const cMid = new THREE.Color("#114734");
  const cOuter = new THREE.Color("#1f6448");
  const cFrost = new THREE.Color("#cfe2f0");
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    const t = THREE.MathUtils.clamp((height * 0.5 - y) / height, 0, 1); // 0 = apex, 1 = skirt

    if (r > 0.001) {
      const angle = Math.atan2(z, x);
      const lobe = Math.pow(0.5 + 0.5 * Math.cos(angle * lobeCount + tierIndex * 0.8), 1.35);
      const subLobe = 0.5 + 0.5 * Math.sin(angle * (lobeCount * 2) - tierIndex * 1.4);
      const radialScale = 0.72 + lobe * 0.31 + subLobe * 0.07;

      const nx = x * radialScale;
      const nz = z * radialScale;
      const droop = -Math.pow(t, 1.85) * (0.16 + lobe * 0.14);
      const ny = y + droop;

      pos.setXYZ(i, nx, ny, nz);

      // Color gradient: dark inner depth -> lush fir -> snow-frosted outer upper ribs
      const radialNorm = THREE.MathUtils.clamp(r / Math.max(0.01, radius * t), 0, 1.2);
      tmp.copy(cInner).lerp(cMid, THREE.MathUtils.smoothstep(t, 0.08, 0.65));
      tmp.lerp(cOuter, THREE.MathUtils.smoothstep(radialNorm, 0.45, 1.0));

      const frostMask =
        THREE.MathUtils.smoothstep(lobe, 0.52, 0.96) *
        THREE.MathUtils.smoothstep(t, 0.35, 0.92) *
        (0.45 + 0.35 * subLobe);
      tmp.lerp(cFrost, frostMask * 0.62);
    } else {
      tmp.copy(cInner);
    }

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an 8-point beveled Bethlehem star geometry.
 */
function createStarGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const points = 8;
  for (let i = 0; i < points * 2; i += 1) {
    const angle = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const isMajor = i % 4 === 0;
    const isMinor = i % 2 === 0 && !isMajor;
    const radius = isMajor ? 0.42 : isMinor ? 0.27 : 0.115;
    const px = Math.cos(angle) * radius;
    const py = Math.sin(angle) * radius;
    if (i === 0) {
      shape.moveTo(px, py);
    } else {
      shape.lineTo(px, py);
    }
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.07,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.032,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

export function createChristmasTree(
  glowTexture: THREE.Texture,
  starFlareTexture: THREE.Texture,
  initialPalette: LightPaletteConfig = LIGHT_PALETTES.hearth
): ChristmasTreeHandle {
  const group = new THREE.Group();
  const baseY = getSnowHeightAt(0, 0);
  group.position.set(0, baseY, 0);

  const disposables: Array<{ dispose: () => void }> = [];
  let activePalette = initialPalette;
  let pulseBoost = 0;

  // 1. Turned wooden base & brass stand collar
  const standWoodGeo = new THREE.CylinderGeometry(0.55, 0.72, 0.34, 24);
  const standWoodMat = new THREE.MeshStandardMaterial({
    color: "#3d2318",
    roughness: 0.55,
    metalness: 0.12,
  });
  const standWood = new THREE.Mesh(standWoodGeo, standWoodMat);
  standWood.position.y = 0.17;
  standWood.castShadow = true;
  standWood.receiveShadow = true;
  group.add(standWood);

  const brassRingGeo = new THREE.TorusGeometry(0.64, 0.045, 12, 32);
  brassRingGeo.rotateX(Math.PI / 2);
  const brassMat = new THREE.MeshStandardMaterial({
    color: "#d4a84f",
    roughness: 0.25,
    metalness: 0.9,
    envMapIntensity: 1.4,
  });
  const brassRing = new THREE.Mesh(brassRingGeo, brassMat);
  brassRing.position.y = 0.28;
  group.add(brassRing);

  const trunkGeo = new THREE.CylinderGeometry(0.14, 0.27, 5.4, 14);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: "#351e14",
    roughness: 0.95,
  });
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 2.85;
  trunk.castShadow = true;
  group.add(trunk);
  disposables.push(standWoodGeo, standWoodMat, brassRingGeo, brassMat, trunkGeo, trunkMat);

  // 2. 9 overlapping sculpted bough tiers
  const tierCount = 9;
  const treeBaseY = 0.95;
  const treeTipY = 6.08;
  const boughMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.04,
    envMapIntensity: 0.55,
  });
  disposables.push(boughMat);

  const getEnvelopeRadiusAt = (y: number): number => {
    const t = THREE.MathUtils.clamp((y - treeBaseY) / (treeTipY - treeBaseY), 0, 1);
    return (1 - Math.pow(t, 0.86)) * 2.18 + 0.14;
  };

  for (let i = 0; i < tierCount; i += 1) {
    const t = i / (tierCount - 1);
    const radius = THREE.MathUtils.lerp(2.26, 0.46, Math.pow(t, 0.88));
    const height = THREE.MathUtils.lerp(1.55, 0.95, t);
    const yCenter = THREE.MathUtils.lerp(1.48, 5.56, t);
    const lobeCount = Math.max(7, Math.round(THREE.MathUtils.lerp(15, 7, t)));

    const tierGeo = createBoughTierGeometry(radius, height, lobeCount, i);
    const tierMesh = new THREE.Mesh(tierGeo, boughMat);
    tierMesh.position.y = yCenter;
    tierMesh.rotation.y = i * 2.39996; // Golden angle offset
    tierMesh.castShadow = true;
    tierMesh.receiveShadow = true;
    group.add(tierMesh);
    disposables.push(tierGeo);
  }

  // 3. Helical golden garland ribbon
  const garlandPoints: THREE.Vector3[] = [];
  const garlandTurns = 7.2;
  const garlandSteps = 220;
  for (let i = 0; i <= garlandSteps; i += 1) {
    const t = i / garlandSteps;
    const y = THREE.MathUtils.lerp(1.06, 5.74, t);
    const r = getEnvelopeRadiusAt(y) * 0.97 + Math.sin(t * Math.PI * 26) * 0.035;
    const angle = t * Math.PI * 2 * garlandTurns;
    const scallopDip = Math.sin(t * Math.PI * garlandTurns * 6) * 0.045;
    garlandPoints.push(
      new THREE.Vector3(Math.cos(angle) * r, y + scallopDip, Math.sin(angle) * r)
    );
  }
  const garlandCurve = new THREE.CatmullRomCurve3(garlandPoints);
  const garlandGeo = new THREE.TubeGeometry(garlandCurve, 220, 0.028, 7, false);
  const garlandMat = new THREE.MeshStandardMaterial({
    color: activePalette.garlandColor,
    roughness: 0.24,
    metalness: 0.92,
    envMapIntensity: 1.6,
  });
  const garlandMesh = new THREE.Mesh(garlandGeo, garlandMat);
  garlandMesh.castShadow = true;
  group.add(garlandMesh);
  disposables.push(garlandGeo, garlandMat);

  // 4. Instanced fairy lights (260 glowing micro-bulbs)
  const bulbCount = 260;
  const bulbGeo = new THREE.SphereGeometry(0.044, 10, 8);
  const bulbMat = new THREE.MeshBasicMaterial({
    color: "#ffffff",
    toneMapped: false,
  });
  const bulbInst = new THREE.InstancedMesh(bulbGeo, bulbMat, bulbCount);
  const bulbMeta: BulbMeta[] = [];
  const dummy = new THREE.Object3D();

  for (let i = 0; i < bulbCount; i += 1) {
    const t = (i + 0.5) / bulbCount;
    const y = THREE.MathUtils.lerp(1.04, 5.82, Math.pow(t, 0.92));
    const baseR = getEnvelopeRadiusAt(y);
    const jitterR = 0.88 + ((i * 37) % 19) * 0.012;
    const r = baseR * jitterR;
    const angle = i * 2.399963 + Math.sin(i * 1.7) * 0.25;

    dummy.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    const s = 0.78 + ((i * 13) % 7) * 0.09;
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    bulbInst.setMatrixAt(i, dummy.matrix);

    bulbMeta.push({
      yNorm: t,
      phase: (i * 1.618) % (Math.PI * 2),
      speed: 1.6 + ((i * 29) % 11) * 0.25,
      slot: i % 5,
    });
  }
  bulbInst.instanceMatrix.needsUpdate = true;
  group.add(bulbInst);
  disposables.push(bulbGeo, bulbMat);

  // 5. Instanced glossy clearcoat baubles + faceted drops + brass caps
  const sphereBaubleCount = 54;
  const dropBaubleCount = 24;
  const totalOrnaments = sphereBaubleCount + dropBaubleCount;

  const baubleSphereGeo = new THREE.SphereGeometry(0.11, 20, 16);
  const baubleDropGeo = new THREE.OctahedronGeometry(0.115, 0);
  baubleDropGeo.scale(0.84, 1.38, 0.84);
  const capGeo = new THREE.CylinderGeometry(0.028, 0.032, 0.04, 10);

  const ornamentMat = new THREE.MeshPhysicalMaterial({
    color: "#ffffff",
    roughness: 0.14,
    metalness: 0.42,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.85,
  });

  const sphereBaubles = new THREE.InstancedMesh(baubleSphereGeo, ornamentMat, sphereBaubleCount);
  const dropBaubles = new THREE.InstancedMesh(baubleDropGeo, ornamentMat, dropBaubleCount);
  const caps = new THREE.InstancedMesh(capGeo, brassMat, totalOrnaments);
  sphereBaubles.castShadow = true;
  dropBaubles.castShadow = true;

  const sphereMeta: OrnamentMeta[] = [];
  const dropMeta: OrnamentMeta[] = [];

  for (let i = 0; i < totalOrnaments; i += 1) {
    const t = (i + 0.35) / totalOrnaments;
    const y = THREE.MathUtils.lerp(1.12, 5.42, Math.pow(t, 0.94));
    const r = getEnvelopeRadiusAt(y) * (0.93 + ((i * 11) % 5) * 0.03);
    const angle = i * 2.399963 * 1.3 + 0.5;
    const bx = Math.cos(angle) * r;
    const bz = Math.sin(angle) * r;
    const scale = THREE.MathUtils.lerp(1.12, 0.68, t);

    dummy.position.set(bx, y, bz);
    dummy.rotation.set(0, angle, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();

    if (i < sphereBaubleCount) {
      sphereBaubles.setMatrixAt(i, dummy.matrix);
      sphereMeta.push({ slot: i % 5, baseScale: scale, phase: i * 0.7 });
    } else {
      dropBaubles.setMatrixAt(i - sphereBaubleCount, dummy.matrix);
      dropMeta.push({ slot: i % 5, baseScale: scale, phase: i * 0.9 });
    }

    dummy.position.set(bx, y + 0.115 * scale, bz);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    caps.setMatrixAt(i, dummy.matrix);
  }
  sphereBaubles.instanceMatrix.needsUpdate = true;
  dropBaubles.instanceMatrix.needsUpdate = true;
  caps.instanceMatrix.needsUpdate = true;
  group.add(sphereBaubles, dropBaubles, caps);
  disposables.push(baubleSphereGeo, baubleDropGeo, capGeo, ornamentMat);

  // 6. Radiant Crown Bethlehem Star Topper
  const starGroup = new THREE.Group();
  starGroup.position.set(0, 6.26, 0);

  const starGeo = createStarGeometry();
  const starMat = new THREE.MeshStandardMaterial({
    color: activePalette.starColor,
    emissive: new THREE.Color(activePalette.starColor),
    emissiveIntensity: 1.25,
    roughness: 0.18,
    metalness: 0.85,
    envMapIntensity: 1.7,
  });
  const starMesh = new THREE.Mesh(starGeo, starMat);
  starGroup.add(starMesh);

  // Inner crystalline star gem
  const gemGeo = new THREE.OctahedronGeometry(0.11, 0);
  const gemMat = new THREE.MeshBasicMaterial({
    color: "#fffef5",
    toneMapped: false,
  });
  const gemMesh = new THREE.Mesh(gemGeo, gemMat);
  starGroup.add(gemMesh);

  const starGlowMat = new THREE.SpriteMaterial({
    map: glowTexture,
    color: activePalette.starColor,
    transparent: true,
    opacity: 0.54,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const starGlow = new THREE.Sprite(starGlowMat);
  starGlow.scale.set(1.75, 1.75, 1);
  starGroup.add(starGlow);

  const starFlareMat = new THREE.SpriteMaterial({
    map: starFlareTexture,
    color: "#fff8db",
    transparent: true,
    opacity: 0.44,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const starFlare = new THREE.Sprite(starFlareMat);
  starFlare.scale.set(1.95, 1.95, 1);
  starGroup.add(starFlare);

  const starLight = new THREE.PointLight(activePalette.starColor, 4.2, 13, 1.5);
  starGroup.add(starLight);

  group.add(starGroup);
  disposables.push(starGeo, starMat, gemGeo, gemMat, starGlowMat, starFlareMat);

  // 7. Interior tree core hearth point lights for warm inner tree glow
  const coreLightLow = new THREE.PointLight(activePalette.warmLightHex, 3.6, 8.5, 1.6);
  coreLightLow.position.set(0, 2.1, 0);
  const coreLightMid = new THREE.PointLight(activePalette.warmLightHex, 2.8, 7.2, 1.6);
  coreLightMid.position.set(0, 4.0, 0);
  group.add(coreLightLow, coreLightMid);

  // Color animation state
  const currentBulbPalette = activePalette.bulbColors.map((hex) => new THREE.Color(hex));
  const targetBulbPalette = activePalette.bulbColors.map((hex) => new THREE.Color(hex));
  const currentOrnamentPalette = activePalette.ornamentColors.map((hex) => new THREE.Color(hex));
  const targetOrnamentPalette = activePalette.ornamentColors.map((hex) => new THREE.Color(hex));
  const targetStarColor = new THREE.Color(activePalette.starColor);
  const targetGarlandColor = new THREE.Color(activePalette.garlandColor);
  const targetWarmColor = new THREE.Color(activePalette.warmLightHex);

  const workColor = new THREE.Color();
  const starWorldPosition = new THREE.Vector3(0, baseY + 6.26, 0);

  return {
    group,
    starWorldPosition,
    getEnvelopeRadiusAt,
    triggerStarPulse(strength = 1.0) {
      pulseBoost = Math.min(2.2, pulseBoost + strength);
    },
    setPalette(palette: LightPaletteConfig) {
      activePalette = palette;
      palette.bulbColors.forEach((hex, idx) => targetBulbPalette[idx].set(hex));
      palette.ornamentColors.forEach((hex, idx) => targetOrnamentPalette[idx].set(hex));
      targetStarColor.set(palette.starColor);
      targetGarlandColor.set(palette.garlandColor);
      targetWarmColor.set(palette.warmLightHex);
    },
    update(elapsed: number, isCelebration: boolean) {
      pulseBoost = Math.max(0, pulseBoost - 0.025);

      for (let i = 0; i < 5; i += 1) {
        currentBulbPalette[i].lerp(targetBulbPalette[i], 0.05);
        currentOrnamentPalette[i].lerp(targetOrnamentPalette[i], 0.05);
      }

      garlandMat.color.lerp(targetGarlandColor, 0.05);
      starMat.color.lerp(targetStarColor, 0.06);
      starMat.emissive.lerp(targetStarColor, 0.06);
      starGlowMat.color.lerp(targetStarColor, 0.06);
      starLight.color.lerp(targetStarColor, 0.06);
      coreLightLow.color.lerp(targetWarmColor, 0.05);
      coreLightMid.color.lerp(targetWarmColor, 0.05);

      // Update fairy bulbs with organic twinkle + celebration/wish wave
      const waveSpeed = isCelebration ? 1.45 : 0.65;
      const wavePos = (elapsed * waveSpeed) % 1.4;
      for (let i = 0; i < bulbCount; i += 1) {
        const meta = bulbMeta[i];
        const baseColor = currentBulbPalette[meta.slot];
        const twinkle = 0.55 + 0.45 * Math.sin(elapsed * meta.speed + meta.phase);
        const distWave = Math.abs(meta.yNorm - wavePos);
        const waveBoost = distWave < 0.16 ? (1 - distWave / 0.16) * (isCelebration ? 1.3 : 0.55) : 0;
        const intensity = 1.05 + twinkle * 0.9 + waveBoost + pulseBoost * 0.7;

        workColor.copy(baseColor).multiplyScalar(intensity);
        bulbInst.setColorAt(i, workColor);
      }
      if (bulbInst.instanceColor) {
        bulbInst.instanceColor.needsUpdate = true;
      }

      // Smoothly update ornament colors
      for (let i = 0; i < sphereBaubleCount; i += 1) {
        sphereBaubles.setColorAt(i, currentOrnamentPalette[sphereMeta[i].slot]);
      }
      if (sphereBaubles.instanceColor) {
        sphereBaubles.instanceColor.needsUpdate = true;
      }
      for (let i = 0; i < dropBaubleCount; i += 1) {
        dropBaubles.setColorAt(i, currentOrnamentPalette[dropMeta[i].slot]);
      }
      if (dropBaubles.instanceColor) {
        dropBaubles.instanceColor.needsUpdate = true;
      }

      // Gentle crown star float, rotation & radiant flare
      starGroup.position.y = 6.26 + Math.sin(elapsed * 1.4) * 0.035;
      starMesh.rotation.y = Math.sin(elapsed * 0.55) * 0.35;
      gemMesh.rotation.y = -elapsed * 0.8;
      starFlareMat.rotation = elapsed * 0.16;

      const starEnergy = 1 + Math.sin(elapsed * 2.2) * 0.1 + pulseBoost * 0.75 + (isCelebration ? 0.28 : 0);
      starMat.emissiveIntensity = 1.25 * starEnergy;
      starLight.intensity = 3.8 * starEnergy;
      const glowScale = 1.75 * (0.94 + starEnergy * 0.12);
      starGlow.scale.set(glowScale, glowScale, 1);
      const flareScale = 1.95 * (0.92 + starEnergy * 0.14);
      starFlare.scale.set(flareScale, flareScale, 1);

      coreLightLow.intensity = 3.5 + Math.sin(elapsed * 1.7) * 0.35 + pulseBoost * 1.4;
      coreLightMid.intensity = 2.7 + Math.cos(elapsed * 1.9) * 0.3 + pulseBoost * 1.1;

      starGroup.getWorldPosition(starWorldPosition);
    },
    dispose() {
      disposables.forEach((d) => d.dispose());
    },
  };
}
