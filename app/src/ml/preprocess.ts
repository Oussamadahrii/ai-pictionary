/**
 * Prétraitement : transforme les traits dessinés par l'enfant en image 28×28 pour le modèle.
 *
 * Le modèle a appris sur les images Quick, Draw!, produites par Google en redessinant les traits
 * vectoriels à basse résolution. On reproduit ce rendu à partir des traits (et non des pixels du
 * canvas) : l'épaisseur du trait reste ainsi la même quelle que soit la taille du dessin.
 *
 * Contrat mesuré en Phase 1 (ml/notebooks/01_exploration.ipynb) :
 * 1. trait clair sur fond noir ;
 * 2. plus grand côté du dessin mis à l'échelle pour que l'encre touche 26 pixels sur 28 ;
 * 3. centrage sur la boîte englobante ;
 * 4. bords anticrénelés (valeurs intermédiaires, pas de binarisation) ;
 * 5. valeurs dans [0, 1].
 *
 * Fonction pure : aucune dépendance au DOM ni à TensorFlow.js, donc testable directement.
 */

export interface Point {
  readonly x: number;
  readonly y: number;
}

export type Stroke = readonly Point[];

export interface BoundingBox {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

export interface PreprocessOptions {
  /** Côté de l'image produite, en pixels. */
  readonly size: number;
  /**
   * Côté occupé par le dessin, épaisseur du trait comprise. Avec l'anticrénelage, les pixels
   * partiellement couverts aux deux bords portent l'encre visible à `drawingSize + 1` pixels.
   */
  readonly drawingSize: number;
  /** Épaisseur du trait, en pixels de l'image produite (calibrée sur le dataset). */
  readonly lineWidth: number;
  /** Sous-échantillons par axe et par pixel, pour l'anticrénelage. */
  readonly supersampling: number;
}

/**
 * Réglages calibrés sur 10 000 tracés Quick, Draw! dont on connaît l'image officielle
 * (npm run check:preprocess) : notre rendu atteint une corrélation de 0,995 avec celui de Google.
 */
export const DEFAULT_OPTIONS: PreprocessOptions = {
  size: 28,
  drawingSize: 25,
  lineWidth: 1.4,
  supersampling: 4,
};

/** Boîte englobante de tous les points, ou null si le dessin est vide. */
export function boundingBox(strokes: readonly Stroke[]): BoundingBox | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const stroke of strokes) {
    for (const { x, y } of stroke) {
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }
  return minX === Infinity ? null : { minX, minY, maxX, maxY };
}

/**
 * Recadre et met à l'échelle les traits dans le repère de l'image (0 à `size`), ratio conservé.
 *
 * La ligne centrale occupe `drawingSize - lineWidth` : avec l'épaisseur du trait, l'encre occupe
 * bien `drawingSize`. Le dessin est centré sur sa boîte englobante.
 */
export function fitStrokes(strokes: readonly Stroke[], options: PreprocessOptions = DEFAULT_OPTIONS): Stroke[] {
  const box = boundingBox(strokes);
  if (box === null) return [];

  const width = box.maxX - box.minX;
  const height = box.maxY - box.minY;
  const longest = Math.max(width, height);
  // Un simple point (longest = 0) est placé au centre, sans mise à l'échelle.
  const scale = longest > 0 ? (options.drawingSize - options.lineWidth) / longest : 0;
  const offsetX = options.size / 2 - (width * scale) / 2;
  const offsetY = options.size / 2 - (height * scale) / 2;

  return strokes.map((stroke) =>
    stroke.map(({ x, y }) => ({
      x: offsetX + (x - box.minX) * scale,
      y: offsetY + (y - box.minY) * scale,
    })),
  );
}

/** Carré de la distance entre le point (px, py) et le segment [a, b]. */
function squaredDistanceToSegment(px: number, py: number, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / lengthSquared));
  const ex = px - (a.x + t * dx);
  const ey = py - (a.y + t * dy);
  return ex * ex + ey * ey;
}

/**
 * Dessine les traits (déjà dans le repère de l'image) avec un trait rond et anticrénelé.
 *
 * Chaque pixel est découpé en `supersampling²` sous-pixels ; sa valeur est la part de
 * sous-pixels couverts par le trait. Renvoie `size²` valeurs dans [0, 1], ligne par ligne.
 */
export function rasterize(strokes: readonly Stroke[], options: PreprocessOptions = DEFAULT_OPTIONS): Float32Array {
  const { size, lineWidth, supersampling: ss } = options;
  const fine = size * ss;
  const covered = new Uint8Array(fine * fine);
  const radius = lineWidth / 2;
  const radiusSquared = radius * radius;

  for (const stroke of strokes) {
    // Un trait d'un seul point (un clic) devient un segment de longueur nulle : un rond.
    const segments = stroke.length === 1 ? [[stroke[0], stroke[0]]] : stroke.slice(1).map((b, i) => [stroke[i], b]);
    for (const [a, b] of segments) {
      // On ne teste que les sous-pixels proches du segment.
      const x0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - radius) * ss));
      const x1 = Math.min(fine - 1, Math.ceil((Math.max(a.x, b.x) + radius) * ss));
      const y0 = Math.max(0, Math.floor((Math.min(a.y, b.y) - radius) * ss));
      const y1 = Math.min(fine - 1, Math.ceil((Math.max(a.y, b.y) + radius) * ss));
      for (let fy = y0; fy <= y1; fy++) {
        const py = (fy + 0.5) / ss;
        for (let fx = x0; fx <= x1; fx++) {
          const index = fy * fine + fx;
          if (covered[index] === 0 && squaredDistanceToSegment((fx + 0.5) / ss, py, a, b) <= radiusSquared) {
            covered[index] = 1;
          }
        }
      }
    }
  }

  const image = new Float32Array(size * size);
  const samples = ss * ss;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let sum = 0;
      for (let sy = 0; sy < ss; sy++) {
        const row = (y * ss + sy) * fine + x * ss;
        for (let sx = 0; sx < ss; sx++) sum += covered[row + sx];
      }
      image[y * size + x] = sum / samples;
    }
  }
  return image;
}

/** Traits bruts (coordonnées quelconques) → image `size × size` prête pour le modèle. */
export function preprocess(strokes: readonly Stroke[], options: PreprocessOptions = DEFAULT_OPTIONS): Float32Array {
  return rasterize(fitStrokes(strokes, options), options);
}
