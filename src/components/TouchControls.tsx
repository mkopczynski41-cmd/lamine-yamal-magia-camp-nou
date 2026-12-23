import { useRef, useState } from 'react';

interface TouchControlsProps {
  superReady: boolean;
  onMove: (dx: number, dy: number) => void;
  onShoot: () => void;
  onSkill: () => void;
  onPass: () => void;
  onSuper: () => void;
}

export function TouchControls({
  superReady,
  onMove,
  onShoot,
  onSkill,
  onPass,
  onSuper,
}: TouchControlsProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const activePointerId = useRef<number | null>(null);

  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnob({ x: dx, y: dy });
    onMove(dx / maxR, dy / maxR);
  };

  const resetStick = () => {
    activePointerId.current = null;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  return (
    <div className="mx-auto flex w-full max-w-[1200px] items-center justify-between gap-4 px-4 py-3 select-none touch-none">
      {/* Left: Virtual Joystick */}
      <div
        ref={padRef}
        onPointerDown={(e) => {
          activePointerId.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (activePointerId.current === e.pointerId) {
            updateStick(e.clientX, e.clientY);
          }
        }}
        onPointerUp={resetStick}
        onPointerCancel={resetStick}
        className="relative flex h-28 w-28 items-center justify-center rounded-full border-2 border-white/20 bg-[#0F1E38]/90"
      >
        <div className="h-12 w-12 rounded-full border border-white/10" />
        <div
          className="absolute h-12 w-12 rounded-full bg-[#EDBB00] shadow-lg"
          style={{
            transform: `translate(${knob.x}px, ${knob.y}px)`,
          }}
        />
      </div>

      {/* Right: Action Buttons */}
      <div className="grid grid-cols-2 gap-2.5 sm:flex sm:items-center sm:gap-3">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onPass();
          }}
          className="min-h-[48px] rounded-xl border border-sky-400/40 bg-[#004D98] px-4 py-3 text-sm font-bold text-white active:scale-95 transition-transform whitespace-nowrap"
        >
          Klepka (Q)
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onSkill();
          }}
          className="min-h-[48px] rounded-xl border border-[#EDBB00]/50 bg-[#A50044] px-4 py-3 text-sm font-bold text-white active:scale-95 transition-transform whitespace-nowrap"
        >
          Zwód 10
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onShoot();
          }}
          className="min-h-[48px] rounded-xl bg-[#EDBB00] px-5 py-3 text-sm font-extrabold text-[#081020] active:scale-95 transition-transform whitespace-nowrap"
        >
          Strzał!
        </button>

        <button
          type="button"
          disabled={!superReady}
          onPointerDown={(e) => {
            e.preventDefault();
            if (superReady) onSuper();
          }}
          className={`min-h-[48px] rounded-xl px-4 py-3 text-sm font-extrabold transition-all whitespace-nowrap ${
            superReady
              ? 'bg-gradient-to-r from-[#004D98] via-[#A50044] to-[#EDBB00] text-white ring-2 ring-[#EDBB00] active:scale-95'
              : 'border border-white/10 bg-slate-800/80 text-slate-500'
          }`}
        >
          Super 304
        </button>
      </div>
    </div>
  );
}
