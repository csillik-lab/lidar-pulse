import React, { useEffect, useRef } from 'react';
import { Award, Share2, X } from 'lucide-react';

interface ConfettiCelebrationProps {
  totalXp: number;
  badgeCount: number;
  onViewBadges: () => void;
  onExportFieldCard: () => void;
  onDismiss: () => void;
}

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  angle: number;
  spin: number;
  tilt: number;
  tiltSpeed: number;
  alpha: number;
}

const CONFETTI_COLORS = ['#38BDF8', '#10B981', '#F59E0B', '#F472B6', '#A78BFA', '#F8FAFC'];

export const ConfettiCelebration: React.FC<ConfettiCelebrationProps> = ({
  totalXp,
  badgeCount,
  onViewBadges,
  onExportFieldCard,
  onDismiss,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const onResize = () => {
      if (!canvas) return;
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', onResize);

    const particles: ConfettiParticle[] = [];
    const spawnBurst = (originX: number, originY: number, dirSign: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const speed = 5 + Math.random() * 11;
        const spread = (Math.random() - 0.35) * 1.35;
        particles.push({
          x: originX,
          y: originY,
          vx: dirSign * Math.cos(spread) * speed * 0.75 + (Math.random() - 0.5) * 5,
          vy: -Math.abs(Math.sin(spread)) * speed - 4 - Math.random() * 6,
          w: 7 + Math.random() * 6,
          h: 4 + Math.random() * 4,
          color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          angle: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 0.18,
          tilt: Math.random() * Math.PI,
          tiltSpeed: 0.08 + Math.random() * 0.1,
          alpha: 1,
        });
      }
    };

    spawnBurst(width * 0.18, height * 0.68, 1, 70);
    spawnBurst(width * 0.82, height * 0.68, -1, 70);

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      ctx.clearRect(0, 0, width, height);

      let alive = 0;
      for (const p of particles) {
        p.vy += 0.22; // Gravity
        p.vx *= 0.99;
        p.vy *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.angle += p.spin;
        p.tilt += p.tiltSpeed;

        if (elapsed > 3400) {
          p.alpha = Math.max(0, p.alpha - 0.018);
        }

        if (p.y < height + 40 && p.alpha > 0.01) {
          alive++;
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.scale(1, Math.cos(p.tilt));
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
          ctx.restore();
        }
      }

      if (alive > 0 && elapsed < 6500) {
        rafId = requestAnimationFrame(step);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center pt-16 sm:pt-20 px-4"
    >
      <canvas ref={canvasRef} className="fixed inset-0 pointer-events-none" aria-hidden="true" />

      <div className="pointer-events-auto relative z-10 max-w-md w-full bg-[#0F1722] border border-emerald-500/60 rounded-xl shadow-2xl p-4 flex items-start gap-3">
        <div className="p-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 shrink-0">
          <Award className="w-5 h-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm sm:text-base font-display font-bold text-slate-100">
            All {badgeCount} LiDAR Mastery Badges Completed!
          </h2>
          <p className="mt-0.5 text-xs text-slate-300 leading-relaxed">
            Congratulations! You mastered Pulse Physics, Multi-Station TLS, Spaceborne GEDI Waveforms, and 3D Processing with <span className="font-mono-data text-emerald-400 font-semibold">{totalXp} XP</span>.
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onViewBadges}
              className="px-3 py-1.5 text-xs font-semibold bg-emerald-500 text-slate-950 rounded-md hover:bg-emerald-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              View Badge Vault
            </button>
            <button
              type="button"
              onClick={onExportFieldCard}
              className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-sky-500 text-slate-950 rounded-md hover:bg-sky-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share Field Card</span>
            </button>
            <button
              type="button"
              onClick={onDismiss}
              className="px-3 py-1.5 text-xs text-slate-300 bg-slate-900 border border-slate-700 rounded-md hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              Continue
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="p-1 text-slate-400 hover:text-white cursor-pointer shrink-0"
          aria-label="Dismiss mastery celebration"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
