import { Capacitor } from '@capacitor/core';
import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SPEECH_RATE, canSpeak, canSpeakWeb, pickVoice, speak, speakWeb } from './speech';
import type { SpeechEnvironment } from './speech';

// Doublures des modules Capacitor : on teste le choix de la voix, pas les plugins.
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: vi.fn(() => false) } }));
vi.mock('@capacitor-community/text-to-speech', () => ({
  TextToSpeech: { speak: vi.fn(() => Promise.resolve()), stop: vi.fn(() => Promise.resolve()) },
}));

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

describe('speakWeb', () => {
  it('lit le texte dans la bonne langue, un peu lentement', () => {
    const { environment, spoken } = fakeEnvironment();

    expect(speakWeb('apple', 'en-GB', environment)).toBe(true);

    expect(spoken).toHaveLength(1);
    expect(spoken[0]).toMatchObject({ text: 'apple', lang: 'en-GB', rate: SPEECH_RATE });
    expect(spoken[0].voice?.name).toBe('Daniel');
  });

  it('coupe la lecture précédente', () => {
    const { environment } = fakeEnvironment();

    speakWeb('une pomme', 'fr-FR', environment);

    expect(environment.synth.cancel).toHaveBeenCalledBefore(vi.mocked(environment.synth.speak));
  });

  it('lit quand même sans voix installée (voix par défaut du système)', () => {
    const { environment, spoken } = fakeEnvironment([]);

    speakWeb('une pomme', 'fr-FR', environment);

    expect(spoken[0].voice).toBeUndefined();
  });

  it('signale quand la synthèse vocale est indisponible', () => {
    expect(speakWeb('une pomme', 'fr-FR', null)).toBe(false);
    expect(canSpeakWeb(null)).toBe(false);
  });
});

describe("speak dans l'app Android", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(Capacitor.isNativePlatform).mockReturnValue(true);
  });

  it('passe par le plugin natif, après avoir coupé la lecture précédente', async () => {
    expect(speak('apple', 'en-GB')).toBe(true);
    await vi.waitFor(() => expect(TextToSpeech.speak).toHaveBeenCalled());

    expect(TextToSpeech.stop).toHaveBeenCalledBefore(vi.mocked(TextToSpeech.speak));
    expect(TextToSpeech.speak).toHaveBeenCalledWith({ text: 'apple', lang: 'en-GB', rate: SPEECH_RATE });
  });

  it('peut toujours parler, même sans Web Speech API', () => {
    expect(canSpeak()).toBe(true);
  });
});
