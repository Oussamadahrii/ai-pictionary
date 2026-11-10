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
