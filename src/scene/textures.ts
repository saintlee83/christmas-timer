import * as THREE from "three";

/**
 * Soft radial exponential glow sprite texture for stars, lanterns, and wish sparks.
 */
export function createGlowTexture(size = 128): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    const half = size / 2;
    const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
    gradient.addColorStop(0.0, "rgba(255, 255, 255, 1.0)");
    gradient.addColorStop(0.18, "rgba(255, 248, 225, 0.85)");
    gradient.addColorStop(0.45, "rgba(255, 218, 150, 0.28)");
    gradient.addColorStop(0.75, "rgba(255, 195, 120, 0.06)");
    gradient.addColorStop(1.0, "rgba(0, 0, 0, 0.0)");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Subtle 4-point star flare texture for crown starlight rays.
 */
export function createStarFlareTexture(size = 256): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    const half = size / 2;
    ctx.clearRect(0, 0, size, size);

    const core = ctx.createRadialGradient(half, half, 0, half, half, half * 0.65);
    core.addColorStop(0, "rgba(255,255,255,0.95)");
    core.addColorStop(0.25, "rgba(255,236,179,0.45)");
    core.addColorStop(1, "rgba(255,200,120,0)");
    ctx.fillStyle = core;
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    ctx.translate(half, half);
    for (let i = 0; i < 2; i += 1) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 2);
      const beam = ctx.createLinearGradient(-half, 0, half, 0);
      beam.addColorStop(0, "rgba(255,255,255,0)");
      beam.addColorStop(0.5, "rgba(255,248,220,0.85)");
      beam.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.ellipse(0, 0, half * 0.94, half * 0.04, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a rich PMREM winter night + warm hearth reflection environment map
 * so metallic ornaments, satin ribbons, and clearcoat ice catch realistic glints.
 */
export function createWinterEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color("#061022");

  // Cool sky dome upper bounce
  const skyLight = new THREE.Mesh(
    new THREE.SphereGeometry(12, 16, 12),
    new THREE.MeshBasicMaterial({ color: "#193860", side: THREE.BackSide })
  );
  envScene.add(skyLight);

  // Aurora reflection ribbon overhead
  const auroraStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 4),
    new THREE.MeshBasicMaterial({ color: "#34d399", side: THREE.DoubleSide })
  );
  auroraStrip.position.set(2, 7.5, -4);
  auroraStrip.rotation.x = Math.PI * 0.35;
  envScene.add(auroraStrip);

  // Warm hearth highlight discs for rich golden ornament speculars
  const warmPanel1 = new THREE.Mesh(
    new THREE.PlaneGeometry(7, 7),
    new THREE.MeshBasicMaterial({ color: "#ffbf69", side: THREE.DoubleSide })
  );
  warmPanel1.position.set(-5, 2.5, 5);
  warmPanel1.lookAt(0, 2, 0);
  envScene.add(warmPanel1);

  const warmPanel2 = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 6),
    new THREE.MeshBasicMaterial({ color: "#ffe8b0", side: THREE.DoubleSide })
  );
  warmPanel2.position.set(5.5, 3.2, 4);
  warmPanel2.lookAt(0, 2, 0);
  envScene.add(warmPanel2);

  // Moonlight crisp highlight
  const moonDisk = new THREE.Mesh(
    new THREE.CircleGeometry(2.2, 24),
    new THREE.MeshBasicMaterial({ color: "#dbeafe", side: THREE.DoubleSide })
  );
  moonDisk.position.set(-6, 8, -7);
  moonDisk.lookAt(0, 0, 0);
  envScene.add(moonDisk);

  const target = pmrem.fromScene(envScene, 0.04);

  // Dispose temporary geometry/materials
  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });
  pmrem.dispose();

  return target.texture;
}
