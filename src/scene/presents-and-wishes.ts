import * as THREE from "three";
import { getSnowHeightAt } from "./snow-terrain";

export interface PresentsAndWishesHandle {
  group: THREE.Group;
  launchWishBurst: (onStarReach?: () => void) => void;
  update: (dt: number, elapsed: number, isCelebration: boolean, starPos: THREE.Vector3) => void;
  dispose: () => void;
}

interface GiftSpec {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  rotY: number;
  boxColor: string;
  ribbonColor: string;
  tiltX?: number;
}

interface WishComet {
  progress: number;
  duration: number;
  startAngle: number;
  onReach?: () => void;
  reached: boolean;
  sprite: THREE.Sprite;
  trail: THREE.Points;
  trailPositions: Float32Array;
}

interface SparkParticle {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  color: THREE.Color;
}

const GIFT_SPECS: GiftSpec[] = [
  { x: -1.35, z: 1.05, w: 0.62, h: 0.44, d: 0.56, rotY: 0.42, boxColor: "#8b1e2b", ribbonColor: "#e6b85c" },
  { x: -0.78, z: 1.48, w: 0.46, h: 0.36, d: 0.46, rotY: -0.24, boxColor: "#164e3f", ribbonColor: "#f3d58d" },
  { x: 0.92, z: 1.38, w: 0.68, h: 0.52, d: 0.6, rotY: -0.58, boxColor: "#1e3a5f", ribbonColor: "#f8fafc" },
  { x: 1.56, z: 0.86, w: 0.48, h: 0.34, d: 0.52, rotY: 0.82, boxColor: "#c29246", ribbonColor: "#991b1b" },
  { x: 0.15, z: 1.65, w: 0.42, h: 0.32, d: 0.42, rotY: 0.18, boxColor: "#ede4d3", ribbonColor: "#9f1239" },
  { x: -1.78, z: -0.22, w: 0.66, h: 0.48, d: 0.62, rotY: 1.15, boxColor: "#1b4332", ribbonColor: "#e6b85c" },
  { x: -1.18, z: -1.26, w: 0.58, h: 0.42, d: 0.54, rotY: -0.75, boxColor: "#9f1239", ribbonColor: "#fef3c7" },
  { x: 0.42, z: -1.56, w: 0.72, h: 0.5, d: 0.64, rotY: 0.36, boxColor: "#1e293b", ribbonColor: "#eab308" },
  { x: 1.48, z: -1.04, w: 0.54, h: 0.44, d: 0.52, rotY: -1.1, boxColor: "#7c2d12", ribbonColor: "#fde68a" },
  { x: 1.88, z: -0.05, w: 0.46, h: 0.38, d: 0.44, rotY: 0.62, boxColor: "#0f766e", ribbonColor: "#f8fafc" },
  { x: -0.38, z: -1.78, w: 0.44, h: 0.3, d: 0.44, rotY: -0.15, boxColor: "#d97706", ribbonColor: "#fffbeb" },
  { x: -1.92, z: 0.72, w: 0.38, h: 0.3, d: 0.38, rotY: 0.9, boxColor: "#312e81", ribbonColor: "#fde047" },
  // Small stacked box resting atop a larger one
  { x: 0.92, z: 1.38, w: 0.34, h: 0.24, d: 0.34, rotY: 0.25, boxColor: "#be123c", ribbonColor: "#fde68a", tiltX: 0.52 },
  { x: -1.35, z: 1.05, w: 0.3, h: 0.22, d: 0.3, rotY: -0.2, boxColor: "#f1f5f9", ribbonColor: "#047857", tiltX: 0.44 },
];

export function createPresentsAndWishes(
  glowTexture: THREE.Texture,
  getTreeRadiusAt: (y: number) => number
): PresentsAndWishesHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // Shared bow & ribbon geometry
  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  const bowGeo = new THREE.TorusKnotGeometry(0.11, 0.028, 36, 8, 2, 3);
  disposables.push(unitBoxGeo, bowGeo);

  GIFT_SPECS.forEach((spec) => {
    const gift = new THREE.Group();
    const groundY = getSnowHeightAt(spec.x, spec.z);
    const yOffset = spec.tiltX ?? 0;
    gift.position.set(spec.x, groundY + spec.h * 0.5 + yOffset, spec.z);
    gift.rotation.y = spec.rotY;

    const boxMat = new THREE.MeshStandardMaterial({
      color: spec.boxColor,
      roughness: 0.62,
      metalness: 0.08,
      envMapIntensity: 0.7,
    });
    const ribbonMat = new THREE.MeshStandardMaterial({
      color: spec.ribbonColor,
      roughness: 0.28,
      metalness: 0.58,
      envMapIntensity: 1.3,
    });

    const boxMesh = new THREE.Mesh(unitBoxGeo, boxMat);
    boxMesh.scale.set(spec.w, spec.h, spec.d);
    boxMesh.castShadow = true;
    boxMesh.receiveShadow = true;
    gift.add(boxMesh);

    const ribbonX = new THREE.Mesh(unitBoxGeo, ribbonMat);
    ribbonX.scale.set(spec.w + 0.015, spec.h + 0.015, spec.d * 0.16);
    gift.add(ribbonX);

    const ribbonZ = new THREE.Mesh(unitBoxGeo, ribbonMat);
    ribbonZ.scale.set(spec.w * 0.16, spec.h + 0.015, spec.d + 0.015);
    gift.add(ribbonZ);

    const bow = new THREE.Mesh(bowGeo, ribbonMat);
    bow.position.y = spec.h * 0.5 + 0.055;
    bow.rotation.x = Math.PI / 2;
    bow.scale.setScalar(Math.min(spec.w, spec.d) * 1.35);
    bow.castShadow = true;
    gift.add(bow);

    group.add(gift);
    disposables.push(boxMat, ribbonMat);
  });

  // Wish Comet & Starburst particle pool
  const activeComets: WishComet[] = [];
  const sparkPool: SparkParticle[] = [];
  const maxSparks = 320;
  const sparkPositions = new Float32Array(maxSparks * 3);
  const sparkColors = new Float32Array(maxSparks * 3);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPositions, 3));
  sparkGeo.setAttribute("color", new THREE.BufferAttribute(sparkColors, 3));

  const sparkMat = new THREE.PointsMaterial({
    size: 0.24,
    map: glowTexture,
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.frustumCulled = false;
  group.add(sparkPoints);
  disposables.push(sparkGeo, sparkMat);

  let celebrationTimer = 0;
  const burstPalette = [
    new THREE.Color("#ffd166"),
    new THREE.Color("#ff9f1c"),
    new THREE.Color("#5eead4"),
    new THREE.Color("#fb7185"),
    new THREE.Color("#fffbeb"),
  ];

  const spawnStarburst = (origin: THREE.Vector3, count = 96) => {
    for (let i = 0; i < count; i += 1) {
      if (sparkPool.length >= maxSparks) {
        sparkPool.shift();
      }
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 1.6 + Math.random() * 3.4;
      sparkPool.push({
        pos: origin.clone(),
        vel: new THREE.Vector3(
          Math.sin(phi) * Math.cos(theta) * speed,
          Math.cos(phi) * speed * 0.85 + 1.2,
          Math.sin(phi) * Math.sin(theta) * speed
        ),
        life: 0,
        maxLife: 1.15 + Math.random() * 1.1,
        color: burstPalette[i % burstPalette.length].clone().multiplyScalar(1.6),
      });
    }
  };

  const launchWishBurst = (onStarReach?: () => void) => {
    const spriteMat = new THREE.SpriteMaterial({
      map: glowTexture,
      color: "#ffe49e",
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.scale.set(0.85, 0.85, 1);

    const trailLength = 34;
    const trailPositions = new Float32Array(trailLength * 3);
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute("position", new THREE.BufferAttribute(trailPositions, 3));
    const trailMat = new THREE.PointsMaterial({
      size: 0.16,
      map: glowTexture,
      color: "#ffd166",
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const trail = new THREE.Points(trailGeo, trailMat);
    trail.frustumCulled = false;

    group.add(sprite, trail);
    activeComets.push({
      progress: 0,
      duration: 1.35,
      startAngle: Math.random() * Math.PI * 2,
      onReach: onStarReach,
      reached: false,
      sprite,
      trail,
      trailPositions,
    });
  };

  return {
    group,
    launchWishBurst,
    update(dt: number, _elapsed: number, isCelebration: boolean, starPos: THREE.Vector3) {
      if (isCelebration) {
        celebrationTimer += dt;
        if (celebrationTimer > 2.8) {
          celebrationTimer = 0;
          const skyBurstOrigin = new THREE.Vector3(
            (Math.random() - 0.5) * 7.5,
            6.8 + Math.random() * 2.2,
            (Math.random() - 0.5) * 4.5 - 1.5
          );
          spawnStarburst(skyBurstOrigin, 72);
        }
      }

      // Advance active Wish Comets spiraling up the Christmas tree
      for (let i = activeComets.length - 1; i >= 0; i -= 1) {
        const comet = activeComets[i];
        comet.progress = Math.min(1, comet.progress + dt / comet.duration);
        const t = comet.progress;
        const ease = 1 - Math.pow(1 - t, 2.2);

        const y = THREE.MathUtils.lerp(0.6, starPos.y, ease);
        const r = (getTreeRadiusAt(y) + 0.32) * (1 - Math.pow(t, 3) * 0.88);
        const angle = comet.startAngle + ease * Math.PI * 6.5;
        const cx = Math.cos(angle) * r;
        const cz = Math.sin(angle) * r;

        comet.sprite.position.set(cx, y, cz);
        const s = 0.72 + Math.sin(t * Math.PI) * 0.45;
        comet.sprite.scale.set(s, s, 1);

        // Shift trail history
        for (let k = comet.trailPositions.length / 3 - 1; k > 0; k -= 1) {
          comet.trailPositions[k * 3] = comet.trailPositions[(k - 1) * 3];
          comet.trailPositions[k * 3 + 1] = comet.trailPositions[(k - 1) * 3 + 1];
          comet.trailPositions[k * 3 + 2] = comet.trailPositions[(k - 1) * 3 + 2];
        }
        comet.trailPositions[0] = cx;
        comet.trailPositions[1] = y;
        comet.trailPositions[2] = cz;
        comet.trail.geometry.attributes.position.needsUpdate = true;

        if (comet.progress >= 1 && !comet.reached) {
          comet.reached = true;
          spawnStarburst(starPos, 110);
          comet.onReach?.();

          group.remove(comet.sprite, comet.trail);
          comet.sprite.material.dispose();
          comet.trail.geometry.dispose();
          (comet.trail.material as THREE.Material).dispose();
          activeComets.splice(i, 1);
        }
      }

      // Advance Starburst spark physics
      for (let i = sparkPool.length - 1; i >= 0; i -= 1) {
        const sp = sparkPool[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparkPool.splice(i, 1);
          continue;
        }
        sp.vel.y -= 2.4 * dt;
        sp.vel.multiplyScalar(Math.pow(0.45, dt));
        sp.pos.addScaledVector(sp.vel, dt);
      }

      // Write spark attributes
      for (let i = 0; i < maxSparks; i += 1) {
        if (i < sparkPool.length) {
          const sp = sparkPool[i];
          const fade = Math.pow(1 - sp.life / sp.maxLife, 1.5);
          sparkPositions[i * 3] = sp.pos.x;
          sparkPositions[i * 3 + 1] = sp.pos.y;
          sparkPositions[i * 3 + 2] = sp.pos.z;
          sparkColors[i * 3] = sp.color.r * fade;
          sparkColors[i * 3 + 1] = sp.color.g * fade;
          sparkColors[i * 3 + 2] = sp.color.b * fade;
        } else {
          sparkPositions[i * 3] = 0;
          sparkPositions[i * 3 + 1] = -999;
          sparkPositions[i * 3 + 2] = 0;
        }
      }
      sparkGeo.attributes.position.needsUpdate = true;
      sparkGeo.attributes.color.needsUpdate = true;
    },
    dispose() {
      activeComets.forEach((c) => {
        c.sprite.material.dispose();
        c.trail.geometry.dispose();
        (c.trail.material as THREE.Material).dispose();
      });
      disposables.forEach((d) => d.dispose());
    },
  };
}
