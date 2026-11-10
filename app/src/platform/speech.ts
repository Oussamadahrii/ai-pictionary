/**
 * Lecture à voix haute des mots, avec la synthèse vocale du navigateur (Web Speech API) :
 * gratuite, hors ligne, sans serveur. Utile pour un enfant qui ne lit pas encore bien.
 *
 * Les écrans n'appellent que speak() et canSpeak() : sur Android, si la WebView ne gère pas la
 * synthèse vocale, il suffira de changer l'implémentation ici (plugin Capacitor natif).
 */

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

export function canSpeak(environment: SpeechEnvironment | null = browserEnvironment()): boolean {
  return environment !== null;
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

/** Lit `text` dans la langue demandée ; renvoie false si la synthèse vocale est indisponible. */
export function speak(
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
