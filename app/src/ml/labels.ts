import { MODEL_URL } from './modelUrl';

/** Une classe reconnue par le modèle, telle que décrite dans public/model/labels.json. */
export interface Label {
  readonly index: number;
  readonly id: string;
  readonly en: string;
  readonly fr: string;
  readonly article: 'un' | 'une' | 'des';
}

/** « une pomme », « un arc-en-ciel », « des lunettes ». */
export function withArticle(label: Label): string {
  return `${label.article} ${label.fr}`;
}

/** « c'est une pomme », « ce sont des lunettes ». */
export function itIs(label: Label): string {
  return `${label.article === 'des' ? 'ce sont' : "c'est"} ${withArticle(label)}`;
}

/** Première lettre en majuscule, pour un début de phrase. */
export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Vérifie la forme de labels.json : l'ordre doit correspondre aux sorties du modèle. */
export function parseLabels(data: unknown): Label[] {
  if (!Array.isArray(data)) throw new Error('labels.json doit contenir un tableau');
  return data.map((entry: unknown, position) => {
    const label = entry as Partial<Label>;
    const valid =
      label.index === position &&
      typeof label.id === 'string' &&
      typeof label.en === 'string' &&
      typeof label.fr === 'string' &&
      (label.article === 'un' || label.article === 'une' || label.article === 'des');
    if (!valid) throw new Error(`labels.json : entrée ${position} invalide`);
    return label as Label;
  });
}

/** Lit labels.json (sans charger TensorFlow.js : utile aux écrans qui n'ont besoin que des noms). */
export async function fetchLabels(baseUrl: string = MODEL_URL): Promise<Label[]> {
  const response = await fetch(`${baseUrl}labels.json`);
  if (!response.ok) throw new Error(`labels.json introuvable (${response.status})`);
  return parseLabels(await response.json());
}
