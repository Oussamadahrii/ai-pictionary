import { describe, expect, it } from 'vitest';

import { HESITANT, SURE, aiSpeech, topGuesses } from './guesses';
import type { Guess } from './guesses';
import { itIs, parseLabels, withArticle } from './labels';
import type { Label } from './labels';

const LABELS: Label[] = [
  { index: 0, id: 'cat', en: 'cat', fr: 'chat', article: 'un' },
  { index: 1, id: 'apple', en: 'apple', fr: 'pomme', article: 'une' },
  { index: 2, id: 'eyeglasses', en: 'eyeglasses', fr: 'lunettes', article: 'des' },
  { index: 3, id: 'sun', en: 'sun', fr: 'soleil', article: 'un' },
];
const guess = (index: number, probability: number): Guess => ({ label: LABELS[index], probability });

describe('labels', () => {
  it("accorde l'article", () => {
    expect(LABELS.map(withArticle)).toEqual(['un chat', 'une pomme', 'des lunettes', 'un soleil']);
  });

  it("accorde « c'est » / « ce sont »", () => {
    expect(itIs(LABELS[1])).toBe("c'est une pomme");
    expect(itIs(LABELS[2])).toBe('ce sont des lunettes');
  });

  it('accepte un labels.json bien formé', () => {
    expect(parseLabels(JSON.parse(JSON.stringify(LABELS)))).toEqual(LABELS);
  });

  it('refuse un labels.json mal ordonné ou incomplet', () => {
    expect(() => parseLabels({})).toThrow();
    expect(() => parseLabels([LABELS[1]])).toThrow('entrée 0');
    expect(() => parseLabels([{ ...LABELS[0], article: 'le' }])).toThrow();
  });
});

describe('topGuesses', () => {
  it('trie les classes de la plus probable à la moins probable', () => {
    const guesses = topGuesses([0.1, 0.5, 0.15, 0.25], LABELS);

    expect(guesses.map((g) => g.label.id)).toEqual(['apple', 'sun', 'eyeglasses']);
    expect(guesses[0].probability).toBe(0.5);
  });

  it('respecte le nombre demandé', () => {
    expect(topGuesses([0.1, 0.5, 0.15, 0.25], LABELS, 1)).toHaveLength(1);
  });
});

describe('aiSpeech', () => {
  it("invite à dessiner quand il n'y a rien à deviner", () => {
    expect(aiSpeech([])).toBe('Dessine quelque chose, je vais deviner\u00A0!');
  });

  it("réfléchit quand elle n'a pas d'idée", () => {
    expect(aiSpeech([guess(0, HESITANT - 0.01), guess(1, 0.1)])).toBe('Hmm… je réfléchis…');
  });

  it('propose ses deux meilleures idées quand elle hésite', () => {
    expect(aiSpeech([guess(0, 0.4), guess(1, 0.3)])).toBe('Je vois… un chat\u00A0? Ou peut-être une pomme\u00A0?');
  });

  it('annonce sa réponse quand elle est sûre', () => {
    expect(aiSpeech([guess(1, SURE), guess(0, 0.1)])).toBe("Je sais\u00A0! C'est une pomme\u00A0!");
  });

  it('accorde la phrase au pluriel', () => {
    expect(aiSpeech([guess(2, 0.9)])).toBe('Je sais\u00A0! Ce sont des lunettes\u00A0!');
    expect(aiSpeech([guess(2, 0.9)], guess(0, 0.8))).toBe('Non, attends… ce sont des lunettes\u00A0!');
  });

  it("se corrige quand elle change d'avis", () => {
    expect(aiSpeech([guess(3, 0.9)], guess(0, 0.8))).toBe("Non, attends… c'est un soleil\u00A0!");
  });

  it('ne se corrige pas si elle confirme la même réponse', () => {
    expect(aiSpeech([guess(3, 0.9)], guess(3, 0.7))).toBe("Je sais\u00A0! C'est un soleil\u00A0!");
  });

  it('ne se corrige pas si elle hésitait seulement avant', () => {
    expect(aiSpeech([guess(3, 0.9)], guess(0, 0.4))).toBe("Je sais\u00A0! C'est un soleil\u00A0!");
  });
});
