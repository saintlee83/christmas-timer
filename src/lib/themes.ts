export type LightPaletteId = "hearth" | "aurora" | "royal" | "champagne";
export type SnowDensityId = "calm" | "flurry" | "storm";
export type CameraPresetId = "vista" | "canopy" | "hearth" | "orbit";
export type RenderQualityId = "ultra" | "balanced" | "eco";

export interface LightPaletteConfig {
  id: LightPaletteId;
  name: string;
  subtitle: string;
  accentHex: string;
  bulbColors: string[];
  ornamentColors: string[];
  auroraPrimary: string;
  auroraSecondary: string;
  starColor: string;
  garlandColor: string;
  warmLightHex: string;
}

export const LIGHT_PALETTES: Record<LightPaletteId, LightPaletteConfig> = {
  hearth: {
    id: "hearth",
    name: "골드",
    subtitle: "Champagne gold & crimson",
    accentHex: "#f6c453",
    bulbColors: ["#ffd166", "#ff9f1c", "#ff5d5d", "#fff3c4", "#34d399"],
    ornamentColors: ["#b91c1c", "#d97706", "#f59e0b", "#fef3c7", "#047857"],
    auroraPrimary: "#2dd4bf",
    auroraSecondary: "#9780ff",
    starColor: "#ffd86b",
    garlandColor: "#e6b85c",
    warmLightHex: "#ffb74d",
  },
  aurora: {
    id: "aurora",
    name: "오로라",
    subtitle: "Glacial emerald & starlight",
    accentHex: "#5eead4",
    bulbColors: ["#5eead4", "#38bdf8", "#a78bfa", "#e0f2fe", "#6ee7b7"],
    ornamentColors: ["#0284c7", "#0d9488", "#7c3aed", "#e2e8f0", "#38bdf8"],
    auroraPrimary: "#34d399",
    auroraSecondary: "#a78bfa",
    starColor: "#bae6fd",
    garlandColor: "#cbd5e1",
    warmLightHex: "#7dd3fc",
  },
  royal: {
    id: "royal",
    name: "루비",
    subtitle: "Ruby velvet & antique brass",
    accentHex: "#fb7185",
    bulbColors: ["#fb7185", "#fbbf24", "#f43f5e", "#fde68a", "#60a5fa"],
    ornamentColors: ["#9f1239", "#be123c", "#b45309", "#1d4ed8", "#fef08a"],
    auroraPrimary: "#38bdf8",
    auroraSecondary: "#f472b6",
    starColor: "#fde047",
    garlandColor: "#d9a441",
    warmLightHex: "#fb923c",
  },
  champagne: {
    id: "champagne",
    name: "크리스털",
    subtitle: "Pearl ivory & rose gold",
    accentHex: "#fde68a",
    bulbColors: ["#fffbeb", "#fde68a", "#fbcfe8", "#bae6fd", "#fef3c7"],
    ornamentColors: ["#f8fafc", "#fcd34d", "#f472b6", "#cbd5e1", "#fbbf24"],
    auroraPrimary: "#67e8f9",
    auroraSecondary: "#f9a8d4",
    starColor: "#fffbeb",
    garlandColor: "#f3e5ab",
    warmLightHex: "#fde68a",
  },
};

export const SNOW_CONFIG: Record<
  SnowDensityId,
  { label: string; ratio: number; speedMultiplier: number; windMultiplier: number }
> = {
  calm: { label: "적게", ratio: 0.35, speedMultiplier: 0.65, windMultiplier: 0.5 },
  flurry: { label: "보통", ratio: 0.72, speedMultiplier: 1.0, windMultiplier: 1.0 },
  storm: { label: "많이", ratio: 1.0, speedMultiplier: 1.48, windMultiplier: 1.85 },
};

export const CAMERA_PRESETS: Record<
  CameraPresetId,
  {
    label: string;
    position: [number, number, number];
    target: [number, number, number];
    autoRotateSpeed: number;
  }
> = {
  vista: {
    label: "전체",
    position: [0.45, 3.25, 13.4],
    target: [0, 2.1, 0],
    autoRotateSpeed: 0,
  },
  canopy: {
    label: "별",
    position: [3.2, 4.9, 6.2],
    target: [0, 4.25, 0],
    autoRotateSpeed: 0.24,
  },
  hearth: {
    label: "선물",
    position: [-3.9, 1.45, 5.2],
    target: [0.1, 1.4, 0],
    autoRotateSpeed: 0.12,
  },
  orbit: {
    label: "회전",
    position: [9.4, 3.7, 9.4],
    target: [0, 2.15, 0],
    autoRotateSpeed: 0.52,
  },
};

export const QUALITY_CONFIG: Record<
  RenderQualityId,
  { label: string; maxDpr: number; bloom: boolean; shadowSize: number; particleRatio: number }
> = {
  ultra: { label: "높음", maxDpr: 2, bloom: true, shadowSize: 2048, particleRatio: 1 },
  balanced: { label: "보통", maxDpr: 1.5, bloom: true, shadowSize: 1024, particleRatio: 0.68 },
  eco: { label: "절전", maxDpr: 1, bloom: false, shadowSize: 512, particleRatio: 0.35 },
};
