"use client";

import { useEffect, useRef, useState } from "react";
import { Eye, Menu, Volume2, VolumeX, X } from "lucide-react";
import {
  CAMERA_PRESETS,
  LIGHT_PALETTES,
  QUALITY_CONFIG,
  SNOW_CONFIG,
  type CameraPresetId,
  type LightPaletteId,
  type RenderQualityId,
  type SnowDensityId,
} from "@/lib/themes";
import { TIMEZONE_OPTIONS } from "@/lib/countdown";

interface ControlDockProps {
  onWish: () => void;
  wishActive: boolean;
  wishesSent: number;
  palette: LightPaletteId;
  onPaletteChange: (id: LightPaletteId) => void;
  snowDensity: SnowDensityId;
  onSnowDensityChange: (id: SnowDensityId) => void;
  cameraPreset: CameraPresetId;
  onCameraPresetChange: (id: CameraPresetId) => void;
  quality: RenderQualityId;
  onQualityChange: (id: RenderQualityId) => void;
  timezone: string;
  onTimezoneChange: (id: string) => void;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  zenMode: boolean;
  onToggleZenMode: () => void;
  previewCelebration: boolean;
  onTogglePreviewCelebration: () => void;
}

export function ControlDock({
  onWish, wishActive, wishesSent,
  palette,
  onPaletteChange,
  snowDensity,
  onSnowDensityChange,
  cameraPreset,
  onCameraPresetChange,
  quality,
  onQualityChange,
  timezone,
  onTimezoneChange,
  audioEnabled,
  onToggleAudio,
  zenMode,
  onToggleZenMode,
  previewCelebration,
  onTogglePreviewCelebration,
}: ControlDockProps) {
  const [open, setOpen] = useState(false);
  const dock = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!dock.current?.contains(event.target as Node)) setOpen(false);
    };
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggle.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  if (zenMode) {
    return (
      <header className="toolbar">
        <button onClick={onToggleZenMode} aria-label="시간 표시" title="시간 표시 (H)"><Eye /></button>
      </header>
    );
  }

  return (
    <header className="toolbar" ref={dock}>
      <button onClick={onToggleAudio} aria-label="배경음" title="배경음 (M)" aria-pressed={audioEnabled}>
        {audioEnabled ? <Volume2 /> : <VolumeX />}
      </button>
      <button ref={toggle} onClick={() => setOpen(!open)} aria-expanded={open} aria-label="설정" title="설정">
        {open ? <X /> : <Menu />}
      </button>
      {open && (
        <aside aria-label="설정">
          <label>시간대
            <select value={timezone} onChange={e => onTimezoneChange(e.target.value)}>
              {TIMEZONE_OPTIONS.map(tz => <option key={tz.id} value={tz.id}>{tz.label}</option>)}
            </select>
          </label>
          <label>트리 조명
            <select value={palette} onChange={e => onPaletteChange(e.target.value as LightPaletteId)}>
              {Object.values(LIGHT_PALETTES).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label>눈의 양
            <select value={snowDensity} onChange={e => onSnowDensityChange(e.target.value as SnowDensityId)}>
              {Object.entries(SNOW_CONFIG).map(([id, v]) => <option key={id} value={id}>{v.label}</option>)}
            </select>
          </label>
          <label>카메라
            <select value={cameraPreset} onChange={e => onCameraPresetChange(e.target.value as CameraPresetId)}>
              {Object.entries(CAMERA_PRESETS).map(([id, v]) => <option key={id} value={id}>{v.label}</option>)}
            </select>
          </label>
          <label>화질
            <select value={quality} onChange={e => onQualityChange(e.target.value as RenderQualityId)}>
              {Object.entries(QUALITY_CONFIG).map(([id, v]) => <option key={id} value={id}>{v.label}</option>)}
            </select>
          </label>
          <label>크리스마스 미리보기
            <input type="checkbox" checked={previewCelebration} onChange={onTogglePreviewCelebration} />
          </label>
          <button onClick={onWish}>{wishActive ? "소원을 빌었어요" : "소원 빌기"}<span>{wishesSent || ""}</span></button>
          <button onClick={() => { setOpen(false); onToggleZenMode(); }}>시간 숨기기</button>
        </aside>
      )}
    </header>
  );
}
