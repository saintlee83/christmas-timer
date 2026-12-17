"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { computeChristmasCountdown, type CountdownSnapshot } from "@/lib/countdown";
import { FestiveAudioEngine } from "@/lib/audio";
import {
  type CameraPresetId,
  type LightPaletteId,
  type RenderQualityId,
  type SnowDensityId,
} from "@/lib/themes";
import type { ChristmasSceneEngine } from "@/scene/ChristmasSceneEngine";
import { WishActions } from "./WishActions";
import { ControlDock } from "./ControlDock";
import { CountdownPlaque } from "./CountdownPlaque";

const ChristmasCanvas = dynamic(
  () => import("./ChristmasCanvas").then((mod) => mod.ChristmasCanvas),
  { ssr: false }
);

const WISHES_STORAGE_KEY = "noel-lumiere-wishes-v1";
const emptySubscribe = () => () => {};

export function ChristmasExperience() {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const [timezone, setTimezone] = useState<string>("local");
  const [palette, setPalette] = useState<LightPaletteId>("hearth");
  const [snowDensity, setSnowDensity] = useState<SnowDensityId>("flurry");
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>("vista");
  const [quality, setQuality] = useState<RenderQualityId>("ultra");
  const [zenMode, setZenMode] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [previewCelebration, setPreviewCelebration] = useState(false);
  const [wishesSent, setWishesSent] = useState(0);
  const [wishActive, setWishActive] = useState(false);
  const [snapshot, setSnapshot] = useState<CountdownSnapshot | null>(null);

  const engineRef = useRef<ChristmasSceneEngine | null>(null);
  const audioRef = useRef<FestiveAudioEngine | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const audioEnabledRef = useRef(false);

  useEffect(() => {
    audioEnabledRef.current = audioEnabled;
  }, [audioEnabled]);

  useEffect(() => {
    const audio = new FestiveAudioEngine();
    audioRef.current = audio;

    const hydrationSyncId = window.setTimeout(() => {
      try {
        const saved = Number.parseInt(
          window.localStorage.getItem(WISHES_STORAGE_KEY) || "0",
          10
        );
        if (Number.isFinite(saved) && saved > 0) {
          setWishesSent(saved);
        }
        const cores = navigator.hardwareConcurrency || 4;
        if (cores <= 4 && window.innerWidth < 640) {
          setQuality("balanced");
        }
      } catch {
        // Ignore storage errors
      }
    }, 0);

    return () => {
      window.clearTimeout(hydrationSyncId);
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      audio.dispose();
      audioRef.current = null;
    };
  }, []);

  // Precision countdown tick aligned cleanly to second boundaries
  useEffect(() => {
    if (!mounted) return;
    let timerId: number | null = null;
    let cancelled = false;

    const tick = () => {
      if (cancelled) return;
      const now = Date.now();
      setSnapshot(computeChristmasCountdown(now, timezone, previewCelebration));
      const msUntilNextSecond = 1000 - (now % 1000) + 12;
      timerId = window.setTimeout(tick, msUntilNextSecond);
    };

    tick();
    return () => {
      cancelled = true;
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
    };
  }, [mounted, timezone, previewCelebration]);

  const recordWish = useCallback(() => {
    setWishesSent((prev) => {
      const next = prev + 1;
      try {
        window.localStorage.setItem(WISHES_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });

    setWishActive(true);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setWishActive(false);
    }, 1800);
  }, []);

  const handleWishStarReached = useCallback(() => {
    if (audioEnabledRef.current) {
      audioRef.current?.playWishChime();
    }
  }, []);

  const handleTriggerWish = useCallback(() => {
    if (engineRef.current) {
      engineRef.current.triggerWish();
    } else {
      recordWish();
    }
  }, [recordWish]);

  const handleToggleAudio = useCallback(async () => {
    if (!audioRef.current) return;
    const next = !audioEnabled;
    const active = await audioRef.current.setEnabled(next);
    setAudioEnabled(active);
  }, [audioEnabled]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("dialog")) return;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;

      if (e.key === "h" || e.key === "H") {
        setZenMode((v) => !v);
      } else if (e.key === "Escape") {
        setZenMode(false);
      } else if (e.key === "m" || e.key === "M") {
        void handleToggleAudio();
      } else if (e.code === "Space" && tag !== "BUTTON") {
        e.preventDefault();
        handleTriggerWish();
      } else if (e.key === "1") {
        setCameraPreset("vista");
      } else if (e.key === "2") {
        setCameraPreset("canopy");
      } else if (e.key === "3") {
        setCameraPreset("hearth");
      } else if (e.key === "4") {
        setCameraPreset("orbit");
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleToggleAudio, handleTriggerWish]);

  const isCelebration = snapshot?.isChristmasDay ?? previewCelebration;

  return (
    <main className="relative h-[100dvh] w-full overflow-hidden winter-sky text-white">
      {/* 3D WebGL Winter Scene */}
      {mounted && (
        <ChristmasCanvas
          palette={palette}
          snowDensity={snowDensity}
          cameraPreset={cameraPreset}
          quality={quality}
          isCelebration={isCelebration}
          onEngineReady={(engine) => {
            engineRef.current = engine;
          }}
          onWishTriggered={recordWish}
          onWishStarReached={handleWishStarReached}
        />
      )}

      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_center,transparent_52%,rgba(2,6,18,0.48)_100%)]"
      />

      <ControlDock
        onWish={handleTriggerWish}
        wishActive={wishActive}
        wishesSent={wishesSent}
        palette={palette}
        onPaletteChange={setPalette}
        snowDensity={snowDensity}
        onSnowDensityChange={setSnowDensity}
        cameraPreset={cameraPreset}
        onCameraPresetChange={setCameraPreset}
        quality={quality}
        onQualityChange={setQuality}
        timezone={timezone}
        onTimezoneChange={setTimezone}
        audioEnabled={audioEnabled}
        onToggleAudio={() => void handleToggleAudio()}
        zenMode={zenMode}
        onToggleZenMode={() => setZenMode((v) => !v)}
        previewCelebration={previewCelebration}
        onTogglePreviewCelebration={() => setPreviewCelebration((v) => !v)}
      />

      <div aria-hidden={zenMode} className={`timer-layer ${zenMode ? "opacity-0" : ""}`}>
        <div>
          <CountdownPlaque snapshot={snapshot} />
          {!zenMode && <WishActions active={wishActive} onWish={handleTriggerWish} />}
        </div>
      </div>
    </main>
  );
}
