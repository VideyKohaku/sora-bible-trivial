import React, { useEffect, useMemo, useState } from 'react';
import { ThemeConfig } from '../game/types';

export function useCountdown(
  phaseDeadline: number | null,
  paused: boolean,
  pausedRemainingMs: number | null
): number | null {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (paused || phaseDeadline === null) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [phaseDeadline, paused]);

  if (paused && pausedRemainingMs !== null) {
    return Math.ceil(pausedRemainingMs / 1000);
  }
  if (phaseDeadline === null) return null;
  return Math.max(0, Math.ceil((phaseDeadline - now) / 1000));
}

// 8-bit chiptune Web Audio synthesizer (no external mp3 required)
let audioCtx: AudioContext | null = null;

export function unlockAudio(): void {
  if (typeof window === 'undefined') return;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
}

export function playChiptune(kind: 'correct' | 'wrong' | 'roll' | 'win' | 'tick', enabled = true): void {
  if (!enabled || !audioCtx || audioCtx.state !== 'running') return;
  const now = audioCtx.currentTime;

  const tone = (freq: number, start: number, dur: number, type: OscillatorType = 'square', gainVal = 0.08) => {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + start);
    gain.gain.setValueAtTime(gainVal, now + start);
    gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now + start);
    osc.stop(now + start + dur);
  };

  if (kind === 'correct') {
    tone(523.25, 0, 0.1);
    tone(659.25, 0.09, 0.1);
    tone(783.99, 0.18, 0.2);
  } else if (kind === 'wrong') {
    tone(220, 0, 0.16, 'sawtooth', 0.07);
    tone(164.81, 0.16, 0.25, 'sawtooth', 0.07);
  } else if (kind === 'roll') {
    tone(330, 0, 0.05);
    tone(440, 0.06, 0.05);
    tone(587, 0.12, 0.08);
  } else if (kind === 'win') {
    tone(523.25, 0, 0.12);
    tone(659.25, 0.12, 0.12);
    tone(783.99, 0.24, 0.12);
    tone(1046.5, 0.36, 0.4);
  } else if (kind === 'tick') {
    tone(880, 0, 0.04, 'square', 0.03);
  }
}

export function buildThemeStyle(theme: ThemeConfig): React.CSSProperties {
  return {
    '--bg-canvas': theme.colors.bgCanvas,
    '--bg-surface': theme.colors.bgSurface,
    '--bg-card': theme.colors.bgCard,
    '--accent': theme.colors.accent,
    '--accent-secondary': theme.colors.accentSecondary,
    '--text-primary': theme.colors.textPrimary,
    '--text-muted': theme.colors.textMuted,
    backgroundColor: theme.colors.bgCanvas,
    color: theme.colors.textPrimary,
  } as React.CSSProperties;
}

export const Background: React.FC<{ theme: ThemeConfig; children: React.ReactNode }> = ({ theme, children }) => {
  const snowflakes = useMemo(
    () =>
      Array.from({ length: 24 }, (_, idx) => ({
        id: idx,
        left: `${(idx * 37) % 100}%`,
        duration: `${7 + (idx % 6) * 2}s`,
        delay: `${-(idx % 7)}s`,
        size: idx % 3 === 0 ? 6 : 4,
      })),
    []
  );

  const stars = useMemo(
    () =>
      Array.from({ length: 18 }, (_, idx) => ({
        id: idx,
        left: `${(idx * 53 + 7) % 98}%`,
        top: `${(idx * 29 + 5) % 45}%`,
        delay: `${(idx % 5) * 0.5}s`,
      })),
    []
  );

  return (
    <div
      data-style={theme.styleVariant}
      style={buildThemeStyle(theme)}
      className="relative min-h-screen overflow-x-hidden"
    >
      {theme.effectsEnabled && (
        <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
          {stars.map((s) => (
            <div
              key={s.id}
              className="pixel-star absolute bg-[#E8B73A]"
              style={{
                left: s.left,
                top: s.top,
                width: 4,
                height: 4,
                animationDelay: s.delay,
              }}
            />
          ))}
          {snowflakes.map((f) => (
            <div
              key={f.id}
              className="pixel-snow absolute bg-white/70"
              style={{
                left: f.left,
                width: f.size,
                height: f.size,
                borderRadius: theme.styleVariant === 'pixel' ? 0 : 999,
                animationDuration: f.duration,
                animationDelay: f.delay,
              }}
            />
          ))}
        </div>
      )}
      <div className="relative z-10">{children}</div>
    </div>
  );
};
