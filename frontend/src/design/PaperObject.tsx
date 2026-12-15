import { useEffect, useRef } from 'react';
import { drawPaper, type PaperModel } from './paperModels';
import { cn } from '@/lib/cn';
import { useMediaQuery } from '@/lib/useMediaQuery';

/** Orthographic miniatures. Only redraw while the camera moves, or on resize/theme change. */
export function PaperObject({ model, className }: { model: PaperModel; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const interactive = useMediaQuery(
    '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)',
  );
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    let turn = 0,
      tilt = 0,
      toTurn = 0,
      toTilt = 0,
      frame = 0;
    let accent = '';
    const draw = () => {
      if (!canvas.width) return;
      const scale = canvas.width / (model === 'stack' ? 460 : 560);
      ctx.resetTransform();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
      drawPaper(ctx, model, turn, tilt, accent);
    };
    const refresh = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * ratio);
      canvas.height = Math.round(canvas.clientHeight * ratio);
      accent = getComputedStyle(canvas).color;
      draw();
    };
    const tick = () => {
      frame = 0;
      turn += (toTurn - turn) * 0.12;
      tilt += (toTilt - tilt) * 0.12;
      draw();
      if (Math.abs(turn - toTurn) + Math.abs(tilt - toTilt) > 0.0005)
        frame = requestAnimationFrame(tick);
    };
    const aim = (e?: PointerEvent) => {
      if (e && e.pointerType !== 'mouse') return;
      toTurn = e ? (e.clientX / window.innerWidth - 0.5) * 0.37 : 0;
      toTilt = e ? (e.clientY / window.innerHeight - 0.5) * 0.24 : 0;
      if (!frame) frame = requestAnimationFrame(tick);
    };
    const reset = () => {
      aim();
    };
    const root = document.documentElement;
    const resize = new ResizeObserver(refresh);
    resize.observe(canvas);
    const theme = new MutationObserver(refresh);
    theme.observe(root, {
      attributes: true,
      attributeFilter: ['data-theme', 'style', 'data-accent-hue'],
    });
    const visibility = new IntersectionObserver(([entry]) => {
      if (interactive && entry?.isIntersecting) window.addEventListener('pointermove', aim);
      else window.removeEventListener('pointermove', aim);
    });
    visibility.observe(canvas);
    if (interactive) root.addEventListener('pointerleave', reset);
    refresh();
    return () => {
      resize.disconnect();
      theme.disconnect();
      visibility.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', aim);
      root.removeEventListener('pointerleave', reset);
    };
  }, [interactive, model]);
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={cn(
        'paper-object pointer-events-none block text-accent',
        model === 'stack' ? 'aspect-square' : 'aspect-[7/5]',
        className,
      )}
    />
  );
}
