"use client";

import { useEffect, useRef, useState } from "react";
import { ChristmasSceneEngine } from "@/scene/ChristmasSceneEngine";
import type {
  CameraPresetId,
  LightPaletteId,
  RenderQualityId,
  SnowDensityId,
} from "@/lib/themes";

interface ChristmasCanvasProps {
  palette: LightPaletteId;
  snowDensity: SnowDensityId;
  cameraPreset: CameraPresetId;
  quality: RenderQualityId;
  isCelebration: boolean;
  onEngineReady?: (engine: ChristmasSceneEngine | null) => void;
  onWishTriggered?: () => void;
  onWishStarReached?: () => void;
}

export function ChristmasCanvas({
  palette,
  snowDensity,
  cameraPreset,
  quality,
  isCelebration,
  onEngineReady,
  onWishTriggered,
  onWishStarReached,
}: ChristmasCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ChristmasSceneEngine | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const wishTriggerCbRef = useRef(onWishTriggered);
  const wishStarCbRef = useRef(onWishStarReached);
  const engineReadyCbRef = useRef(onEngineReady);

  useEffect(() => {
    wishTriggerCbRef.current = onWishTriggered;
    wishStarCbRef.current = onWishStarReached;
    engineReadyCbRef.current = onEngineReady;
  }, [onWishTriggered, onWishStarReached, onEngineReady]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let engine: ChristmasSceneEngine | null = null;
    try {
      engine = new ChristmasSceneEngine({
        container: el,
        initialPalette: palette,
        initialSnow: snowDensity,
        initialPreset: cameraPreset,
        initialQuality: quality,
        onWishTriggered: () => wishTriggerCbRef.current?.(),
        onWishStarReached: () => wishStarCbRef.current?.(),
        onWebGLError: () => {
          queueMicrotask(() => setWebglFailed(true));
        },
      });
      engineRef.current = engine;
      engineReadyCbRef.current?.(engine);
    } catch {
      queueMicrotask(() => setWebglFailed(true));
    }

    return () => {
      engineReadyCbRef.current?.(null);
      engineRef.current = null;
      engine?.dispose();
    };
    // Mount WebGL context once; reactive updates happen in dedicated effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    engineRef.current?.setPalette(palette);
  }, [palette]);

  useEffect(() => {
    engineRef.current?.setSnowDensity(snowDensity);
  }, [snowDensity]);

  useEffect(() => {
    engineRef.current?.applyCameraPreset(cameraPreset, false);
  }, [cameraPreset]);

  useEffect(() => {
    engineRef.current?.setQuality(quality);
  }, [quality]);

  useEffect(() => {
    engineRef.current?.setCelebrationMode(isCelebration);
  }, [isCelebration]);

  if (webglFailed) return null;

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 h-full w-full cursor-grab active:cursor-grabbing select-none"
      aria-label="크리스마스 트리. 드래그로 회전하고 스크롤로 확대하거나 클릭해서 소원을 빌 수 있어요."
    />
  );
}
