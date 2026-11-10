import { useEffect, useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';

import type { Point, Stroke } from '../ml/preprocess';
import './DrawingCanvas.css';

interface DrawingCanvasProps {
  readonly strokes: readonly Stroke[];
  readonly onStart: (point: Point) => void;
  readonly onMove: (points: readonly Point[]) => void;
  readonly onEnd: () => void;
  readonly disabled?: boolean;
}

/** Épaisseur du trait affiché (en pixels CSS) : épais, pour des doigts d'enfant. */
const PEN_WIDTH = 10;

/**
 * Zone de dessin basée sur les Pointer Events : une seule API pour la souris, le doigt et le
 * stylet. Le composant est « contrôlé » : il affiche les traits qu'on lui donne et signale les
 * gestes, mais ne stocke rien lui-même (l'état vit dans le reducer de src/drawing/).
 */
const DrawingCanvas: React.FC<DrawingCanvasProps> = ({ strokes, onStart, onMove, onEnd, disabled = false }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Le doigt qui dessine : on ignore un second doigt posé en même temps.
  const activePointer = useRef<number | null>(null);

  // Redessine tous les traits à chaque changement (quelques centaines de points : instantané).
  // Un ResizeObserver garde le canvas net si sa taille change (rotation de l'écran…).
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const draw = () => {
      // Sur un écran haute densité, 1 pixel CSS = plusieurs pixels physiques : on agrandit le
      // tampon du canvas d'autant, sinon le trait serait flou.
      const ratio = window.devicePixelRatio || 1;
      const { width, height } = canvas.getBoundingClientRect();
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      const context = canvas.getContext('2d');
      if (!context) return;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      context.lineCap = 'round';
      context.lineJoin = 'round';
      context.lineWidth = PEN_WIDTH;
      context.strokeStyle = getComputedStyle(canvas).getPropertyValue('--pen-color').trim() || '#3b2a72';
      context.fillStyle = context.strokeStyle;
      for (const stroke of strokes) {
        if (stroke.length === 1) {
          context.beginPath();
          context.arc(stroke[0].x, stroke[0].y, PEN_WIDTH / 2, 0, Math.PI * 2);
          context.fill();
          continue;
        }
        context.beginPath();
        stroke.forEach(({ x, y }, index) => (index === 0 ? context.moveTo(x, y) : context.lineTo(x, y)));
        context.stroke();
      }
    };

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [strokes]);

  const toPoint = (event: { clientX: number; clientY: number }): Point => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  const handleDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (disabled || activePointer.current !== null) return;
    activePointer.current = event.pointerId;
    // La « capture » garantit qu'on reçoit la suite du geste même si le doigt sort du canvas.
    event.currentTarget.setPointerCapture(event.pointerId);
    onStart(toPoint(event));
  };

  const handleMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (event.pointerId !== activePointer.current) return;
    // Le navigateur regroupe les mouvements rapides en un seul événement : on récupère tous les
    // points intermédiaires pour garder un trait fidèle.
    const coalesced = event.nativeEvent.getCoalescedEvents?.() ?? [];
    onMove((coalesced.length > 0 ? coalesced : [event]).map(toPoint));
  };

  const handleUp = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (event.pointerId !== activePointer.current) return;
    activePointer.current = null;
    onEnd();
  };

  return (
    <canvas
      ref={canvasRef}
      className="drawing-canvas"
      data-testid="drawing-canvas"
      aria-label="Zone de dessin"
      role="img"
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
    />
  );
};

export default DrawingCanvas;
