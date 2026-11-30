/**
 * Lecture à voix haute des mots : utile pour un enfant qui ne lit pas encore bien.
 *
 * - Sur le web : synthèse vocale du navigateur (Web Speech API), gratuite et hors ligne.
 * - Dans l'app Android : plugin Capacitor natif, car la WebView Android gère mal la Web Speech API.
 *
 * Les écrans n'appellent que speak() et canSpeak(), sans savoir quelle voix est utilisée.
 */
import { Capacitor } from '@capacitor/core';
import { TextToSpeech } from '@capacitor-community/text-to-speech';

export type SpeechLanguage = 'fr-FR' | 'en-GB';

/** Débit un peu ralenti : plus facile à comprendre pour un enfant. */
export const SPEECH_RATE = 0.85;

export interface SpeechEnvironment {
  readonly synth: Pick<SpeechSynthesis, 'speak' | 'cancel' | 'getVoices'>;
  readonly createUtterance: (text: string) => SpeechSynthesisUtterance;
}

function browserEnvironment(): SpeechEnvironment | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
    return null;
  }
  return { synth: window.speechSynthesis, createUtterance: (text) => new SpeechSynthesisUtterance(text) };
}

export function canSpeak(): boolean {
  return Capacitor.isNativePlatform() || canSpeakWeb();
}

export function canSpeakWeb(environment: SpeechEnvironment | null = browserEnvironment()): boolean {
  return environment !== null;
}

/** Lit `text` dans la langue demandée ; renvoie false si aucune synthèse vocale n'est disponible. */
export function speak(text: string, language: SpeechLanguage): boolean {
  if (!Capacitor.isNativePlatform()) return speakWeb(text, language);
  // stop() coupe la lecture précédente, comme cancel() sur le web.
  void TextToSpeech.stop()
    .then(() => TextToSpeech.speak({ text, lang: language, rate: SPEECH_RATE }))
    .catch(() => undefined); // pas de voix installée pour cette langue : on reste silencieux
  return true;
}

/** Choisit une voix de la bonne langue (« en-GB », sinon n'importe quel « en-… »). */
export function pickVoice(
  voices: readonly SpeechSynthesisVoice[],
  language: SpeechLanguage,
): SpeechSynthesisVoice | undefined {
  const prefix = language.split('-')[0];
  return (
    voices.find((voice) => voice.lang.replace('_', '-') === language) ??
    voices.find((voice) => voice.lang.toLowerCase().startsWith(prefix))
  );
}

/** Version web : Web Speech API. */
export function speakWeb(
  text: string,
  language: SpeechLanguage,
  environment: SpeechEnvironment | null = browserEnvironment(),
): boolean {
  if (!environment) return false;
  const utterance = environment.createUtterance(text);
  utterance.lang = language;
  utterance.rate = SPEECH_RATE;
  const voice = pickVoice(environment.synth.getVoices(), language);
  if (voice) utterance.voice = voice;
  // Un nouvel appui sur 🔊 coupe la lecture précédente au lieu de s'empiler derrière.
  environment.synth.cancel();
  environment.synth.speak(utterance);
  return true;
}
