import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import {
  CAMERA_PRESETS,
  LIGHT_PALETTES,
  QUALITY_CONFIG,
  type CameraPresetId,
  type LightPaletteId,
  type RenderQualityId,
  type SnowDensityId,
} from "@/lib/themes";
import {
  createGlowTexture,
  createStarFlareTexture,
  createWinterEnvironment,
} from "./textures";
import { createAuroraSky } from "./aurora-sky";
import { createSnowTerrain } from "./snow-terrain";
import { createChristmasTree } from "./christmas-tree";
import { createPresentsAndWishes } from "./presents-and-wishes";
import { createSnowParticles } from "./snow-particles";

export interface SceneEngineOptions {
  container: HTMLElement;
  initialPalette: LightPaletteId;
  initialSnow: SnowDensityId;
  initialPreset: CameraPresetId;
  initialQuality: RenderQualityId;
  onWishTriggered?: () => void;
  onWishStarReached?: () => void;
  onWebGLError?: () => void;
}

export class ChristmasSceneEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private composerTarget: THREE.WebGLRenderTarget | null = null;

  private envTexture: THREE.Texture;
  private glowTexture: THREE.Texture;
  private starFlareTexture: THREE.Texture;

  private auroraSky: ReturnType<typeof createAuroraSky>;
  private snowTerrain: ReturnType<typeof createSnowTerrain>;
  private tree: ReturnType<typeof createChristmasTree>;
  private presentsAndWishes: ReturnType<typeof createPresentsAndWishes>;
  private snowParticles: ReturnType<typeof createSnowParticles>;

  private moonLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;

  private quality: RenderQualityId;
  private snowDensity: SnowDensityId;
  private isCelebration = false;
  private reducedMotion = false;

  private animFrameId: number | null = null;
  private lastTime = performance.now();
  private elapsed = 0;

  private cameraGoalPos = new THREE.Vector3();
  private cameraGoalTarget = new THREE.Vector3();
  private isTransitioningCamera = false;

  private pointerDownPos = { x: 0, y: 0 };
  private resizeObserver: ResizeObserver;
  private onWishTriggered?: () => void;
  private onWishStarReached?: () => void;
  private disposed = false;

  constructor(options: SceneEngineOptions) {
    this.container = options.container;
    this.quality = options.initialQuality;
    this.snowDensity = options.initialSnow;
    this.onWishTriggered = options.onWishTriggered;
    this.onWishStarReached = options.onWishStarReached;

    if (typeof window !== "undefined") {
      this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    }

    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: "high-performance",
        alpha: false,
      });
    } catch {
      options.onWebGLError?.();
      throw new Error("WebGL initialization unavailable");
    }

    const qCfg = QUALITY_CONFIG[this.quality];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, qCfg.maxDpr));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#040b18");
    this.scene.fog = new THREE.FogExp2("#24375a", 0.025);

    const aspect = width / height;
    const baseFov = aspect < 0.85 ? 52 : 44;
    this.camera = new THREE.PerspectiveCamera(baseFov, aspect, 0.15, 160);

    // Controls setup
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.enablePan = false;
    this.controls.minDistance = 4.2;
    this.controls.maxDistance = 19.5;
    this.controls.minPolarAngle = 0.25;
    this.controls.maxPolarAngle = Math.PI * 0.482;
    this.controls.autoRotate = !this.reducedMotion;

    this.controls.addEventListener("start", () => {
      this.isTransitioningCamera = false;
    });

    // Procedural PBR winter environment map
    this.envTexture = createWinterEnvironment(this.renderer);
    this.scene.environment = this.envTexture;

    this.glowTexture = createGlowTexture(128);
    this.starFlareTexture = createStarFlareTexture(256);

    // Atmospheric lighting rig
    this.hemiLight = new THREE.HemisphereLight("#6ea8fe", "#28211b", 0.62);
    this.scene.add(this.hemiLight);

    this.moonLight = new THREE.DirectionalLight("#a8cbf8", 1.55);
    this.moonLight.position.set(-8.5, 12.5, -10.5);
    this.moonLight.castShadow = true;
    this.moonLight.shadow.mapSize.set(qCfg.shadowSize, qCfg.shadowSize);
    this.moonLight.shadow.camera.near = 1;
    this.moonLight.shadow.camera.far = 36;
    const shadowBound = 9.5;
    this.moonLight.shadow.camera.left = -shadowBound;
    this.moonLight.shadow.camera.right = shadowBound;
    this.moonLight.shadow.camera.top = shadowBound;
    this.moonLight.shadow.camera.bottom = -shadowBound;
    this.moonLight.shadow.bias = -0.0005;
    this.scene.add(this.moonLight);

    this.rimLight = new THREE.DirectionalLight("#7dd3fc", 0.85);
    this.rimLight.position.set(7.5, 6.2, 8.0);
    this.scene.add(this.rimLight);

    // Scene modules
    const palette = LIGHT_PALETTES[options.initialPalette];
    this.auroraSky = createAuroraSky();
    this.auroraSky.setAuroraColors(palette.auroraPrimary, palette.auroraSecondary);

    this.snowTerrain = createSnowTerrain(this.glowTexture);
    this.snowTerrain.setLanternTint(palette.warmLightHex);

    this.tree = createChristmasTree(this.glowTexture, this.starFlareTexture, palette);
    this.presentsAndWishes = createPresentsAndWishes(
      this.glowTexture,
      this.tree.getEnvelopeRadiusAt
    );
    this.snowParticles = createSnowParticles(3400);
    this.snowParticles.setDensity(this.snowDensity, qCfg.particleRatio);

    this.scene.add(
      this.auroraSky.group,
      this.snowTerrain.group,
      this.tree.group,
      this.presentsAndWishes.group,
      this.snowParticles.group
    );

    // Apply initial camera preset immediately (without tween)
    this.applyCameraPreset(options.initialPreset, true);

    // Build postprocessing pipeline
    this.rebuildComposer(width, height);

    // Pointer click-vs-drag detection for launching Wish Comets
    const dom = this.renderer.domElement;
    dom.addEventListener("pointerdown", this.handlePointerDown);
    dom.addEventListener("pointerup", this.handlePointerUp);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.animate();
  }

  private rebuildComposer(width: number, height: number): void {
    if (this.composerTarget) {
      this.composerTarget.dispose();
      this.composerTarget = null;
    }
    this.composer = null;
    this.bloomPass = null;

    const qCfg = QUALITY_CONFIG[this.quality];
    const dpr = Math.min(window.devicePixelRatio || 1, qCfg.maxDpr);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height);

    if (!qCfg.bloom) {
      return;
    }

    const rtWidth = Math.max(1, Math.floor(width * dpr));
    const rtHeight = Math.max(1, Math.floor(height * dpr));
    const samples = this.renderer.capabilities.isWebGL2 && this.quality === "ultra" ? 4 : 0;

    this.composerTarget = new THREE.WebGLRenderTarget(rtWidth, rtHeight, {
      type: THREE.HalfFloatType,
      samples,
    });

    const composer = new EffectComposer(this.renderer, this.composerTarget);
    composer.setPixelRatio(dpr);
    composer.setSize(width, height);

    const renderPass = new RenderPass(this.scene, this.camera);
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.42, // subtle luxury glow strength
      0.58, // soft radius
      0.82 // high threshold so snow stays crisp while star/lights bloom
    );
    const outputPass = new OutputPass();

    composer.addPass(renderPass);
    composer.addPass(bloomPass);
    composer.addPass(outputPass);

    this.composer = composer;
    this.bloomPass = bloomPass;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  };

  private handlePointerUp = (e: PointerEvent): void => {
    const dist = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y
    );
    if (dist < 6) {
      this.triggerWish();
    }
  };

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    const aspect = width / height;

    this.camera.aspect = aspect;
    this.camera.fov = aspect < 0.85 ? 52 : 44;
    this.camera.updateProjectionMatrix();

    if (this.composer && this.bloomPass) {
      const qCfg = QUALITY_CONFIG[this.quality];
      const dpr = Math.min(window.devicePixelRatio || 1, qCfg.maxDpr);
      this.renderer.setPixelRatio(dpr);
      this.renderer.setSize(width, height);
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(width, height);
      this.bloomPass.setSize(width, height);
    } else {
      this.renderer.setSize(width, height);
    }
  }

  public applyCameraPreset(presetId: CameraPresetId, immediate = false): void {
    const preset = CAMERA_PRESETS[presetId];
    const aspect = this.camera.aspect || 1;
    const mobilePullback = aspect < 0.85 ? 1.17 : 1.0;
    const targetShiftY = aspect < 0.85 ? -0.1 : 0;

    this.cameraGoalPos.set(
      preset.position[0] * mobilePullback,
      preset.position[1] + (aspect < 0.85 ? 0.25 : 0),
      preset.position[2] * mobilePullback
    );
    this.cameraGoalTarget.set(
      preset.target[0],
      preset.target[1] + targetShiftY,
      preset.target[2]
    );

    this.controls.autoRotateSpeed = preset.autoRotateSpeed;
    this.controls.autoRotate = !this.reducedMotion;

    if (immediate) {
      this.camera.position.copy(this.cameraGoalPos);
      this.controls.target.copy(this.cameraGoalTarget);
      this.controls.update();
      this.isTransitioningCamera = false;
    } else {
      this.isTransitioningCamera = true;
    }
  }

  public setPalette(paletteId: LightPaletteId): void {
    const palette = LIGHT_PALETTES[paletteId];
    this.tree.setPalette(palette);
    this.auroraSky.setAuroraColors(palette.auroraPrimary, palette.auroraSecondary);
    this.snowTerrain.setLanternTint(palette.warmLightHex);
  }

  public setSnowDensity(density: SnowDensityId): void {
    this.snowDensity = density;
    this.snowParticles.setDensity(density, QUALITY_CONFIG[this.quality].particleRatio);
  }

  public setQuality(quality: RenderQualityId): void {
    if (this.quality === quality) return;
    this.quality = quality;
    const qCfg = QUALITY_CONFIG[quality];
    this.moonLight.shadow.mapSize.set(qCfg.shadowSize, qCfg.shadowSize);
    this.moonLight.shadow.map?.dispose();
    this.moonLight.shadow.map = null;

    this.snowParticles.setDensity(this.snowDensity, qCfg.particleRatio);
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.rebuildComposer(width, height);
  }

  public setCelebrationMode(active: boolean): void {
    this.isCelebration = active;
  }

  public triggerWish(): void {
    this.onWishTriggered?.();
    this.presentsAndWishes.launchWishBurst(() => {
      this.tree.triggerStarPulse(1.4);
      this.onWishStarReached?.();
    });
  }

  private animate = (): void => {
    if (this.disposed) return;
    this.animFrameId = window.requestAnimationFrame(this.animate);

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(rawDt, 0.05);
    const motionScale = this.reducedMotion ? 0.25 : 1.0;
    this.elapsed += dt * motionScale;

    if (this.isTransitioningCamera) {
      this.camera.position.lerp(this.cameraGoalPos, 0.06);
      this.controls.target.lerp(this.cameraGoalTarget, 0.06);
      if (
        this.camera.position.distanceTo(this.cameraGoalPos) < 0.04 &&
        this.controls.target.distanceTo(this.cameraGoalTarget) < 0.03
      ) {
        this.isTransitioningCamera = false;
      }
    }

    this.controls.update();

    this.auroraSky.update(this.elapsed);
    this.snowTerrain.update(this.elapsed);
    this.tree.update(this.elapsed, this.isCelebration);
    this.presentsAndWishes.update(
      dt * motionScale,
      this.elapsed,
      this.isCelebration,
      this.tree.starWorldPosition
    );
    this.snowParticles.update(this.elapsed);

    if (this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  };

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    if (this.animFrameId !== null) {
      window.cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }

    this.resizeObserver.disconnect();
    const dom = this.renderer.domElement;
    dom.removeEventListener("pointerdown", this.handlePointerDown);
    dom.removeEventListener("pointerup", this.handlePointerUp);

    this.controls.dispose();
    this.auroraSky.dispose();
    this.snowTerrain.dispose();
    this.tree.dispose();
    this.presentsAndWishes.dispose();
    this.snowParticles.dispose();

    this.envTexture.dispose();
    this.glowTexture.dispose();
    this.starFlareTexture.dispose();
    this.composerTarget?.dispose();
    this.moonLight.shadow.map?.dispose();

    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
