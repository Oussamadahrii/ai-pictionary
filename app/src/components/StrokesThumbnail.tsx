import { boundingBox } from '../ml/preprocess';
import type { Stroke } from '../ml/preprocess';

interface StrokesThumbnailProps {
  readonly strokes: readonly Stroke[];
  readonly label: string;
}

/** Miniature vectorielle d'un dessin (SVG) : nette à toutes les tailles, sans canvas. */
const StrokesThumbnail: React.FC<StrokesThumbnailProps> = ({ strokes, label }) => {
  const box = boundingBox(strokes);
  if (!box) {
    return <svg viewBox="0 0 10 10" role="img" aria-label={`${label} (rien dessiné)`} className="strokes-thumbnail" />;
  }
  // Cadre carré centré sur le dessin, avec une marge, et trait proportionnel à sa taille.
  const size = Math.max(box.maxX - box.minX, box.maxY - box.minY, 1);
  const side = size * 1.2;
  const left = (box.minX + box.maxX) / 2 - side / 2;
  const top = (box.minY + box.maxY) / 2 - side / 2;
  const viewBox = [left, top, side, side].join(' ');

  return (
    <svg viewBox={viewBox} role="img" aria-label={label} className="strokes-thumbnail">
      <g fill="none" stroke="currentColor" strokeWidth={size * 0.035} strokeLinecap="round" strokeLinejoin="round">
        {strokes.map((stroke, index) =>
          stroke.length === 1 ? (
            <circle key={index} cx={stroke[0].x} cy={stroke[0].y} r={size * 0.02} fill="currentColor" />
          ) : (
            <polyline key={index} points={stroke.map(({ x, y }) => `${x},${y}`).join(' ')} />
          ),
        )}
      </g>
    </svg>
  );
};

export default StrokesThumbnail;
