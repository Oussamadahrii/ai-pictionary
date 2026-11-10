import { describe, expect, it, vi } from 'vitest';

import { SPEECH_RATE, canSpeak, pickVoice, speak } from './speech';
import type { SpeechEnvironment } from './speech';

const voice = (lang: string, name = lang) => ({ lang, name }) as SpeechSynthesisVoice;
const VOICES = [voice('fr-FR', 'Amélie'), voice('en-US', 'Samantha'), voice('en-GB', 'Daniel')];

/** Fausse synthèse vocale : jsdom n'implémente pas la Web Speech API. */
function fakeEnvironment(voices = VOICES) {
  const spoken: SpeechSynthesisUtterance[] = [];
  const environment: SpeechEnvironment = {
    synth: { speak: vi.fn((u) => spoken.push(u)), cancel: vi.fn(), getVoices: () => voices },
    createUtterance: (text) => ({ text }) as SpeechSynthesisUtterance,
  };
  return { environment, spoken };
}

describe('pickVoice', () => {
  it('préfère la voix exacte de la langue', () => {
    expect(pickVoice(VOICES, 'en-GB')?.name).toBe('Daniel');
    expect(pickVoice(VOICES, 'fr-FR')?.name).toBe('Amélie');
  });

  it('se rabat sur une autre variante de la langue, ou sur rien', () => {
    expect(pickVoice([voice('en-US')], 'en-GB')?.lang).toBe('en-US');
    expect(pickVoice([voice('en_GB', 'Android')], 'en-GB')?.name).toBe('Android');
    expect(pickVoice([voice('de-DE')], 'fr-FR')).toBeUndefined();
  });
});

describe('speak', () => {
  it('lit le texte dans la bonne langue, un peu lentement', () => {
    const { environment, spoken } = fakeEnvironment();

    expect(speak('apple', 'en-GB', environment)).toBe(true);

    expect(spoken).toHaveLength(1);
    expect(spoken[0]).toMatchObject({ text: 'apple', lang: 'en-GB', rate: SPEECH_RATE });
    expect(spoken[0].voice?.name).toBe('Daniel');
  });

  it('coupe la lecture précédente', () => {
    const { environment } = fakeEnvironment();

    speak('une pomme', 'fr-FR', environment);

    expect(environment.synth.cancel).toHaveBeenCalledBefore(vi.mocked(environment.synth.speak));
  });

  it('lit quand même sans voix installée (voix par défaut du système)', () => {
    const { environment, spoken } = fakeEnvironment([]);

    speak('une pomme', 'fr-FR', environment);

    expect(spoken[0].voice).toBeUndefined();
  });

  it('signale quand la synthèse vocale est indisponible', () => {
    expect(speak('une pomme', 'fr-FR', null)).toBe(false);
    expect(canSpeak(null)).toBe(false);
  });
});
