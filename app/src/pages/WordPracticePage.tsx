import { IonButton, IonContent, IonPage } from '@ionic/react';
import { useEffect, useReducer } from 'react';

import AppHeader from '../components/AppHeader';
import DrawingBoard from '../components/DrawingBoard';
import TargetCard from '../components/TargetCard';
import { pickOne } from '../game/words';
import { useDrawingSession } from '../hooks/useDrawingSession';
import { useGoHome } from '../hooks/useGoHome';
import { capitalize, itIs, withArticle } from '../ml/labels';
import type { Label } from '../ml/labels';
import { celebrate } from '../platform/haptics';
import { speak } from '../platform/speech';
import { WORD_COUNT } from '../progress/progress';
import type { Language } from '../progress/progress';
import { useProgress } from '../progress/progressContext';
import { hintFor } from '../words/hints';
import { INITIAL_PRACTICE, SERIES_LENGTH, practiceReducer, wordNumber } from '../words/practice';
import type { PracticeResult } from '../words/practice';
import './WordPracticePage.css';

const NBSP = '\u00A0';

interface LanguageSettings {
  readonly title: string;
  readonly caption: string;
  readonly word: (label: Label) => string;
  /** Le mot dans le bilan de fin de série. */
  readonly summaryWord: (label: Label) => string;
  readonly say: (label: Label) => void;
  readonly success: (label: Label) => string;
}

const SETTINGS: Record<Language, LanguageSettings> = {
  fr: {
    title: 'Apprends les mots',
    caption: 'Écoute, puis dessine…',
    word: withArticle,
    summaryWord: withArticle,
    say: (label) => speak(withArticle(label), 'fr-FR'),
    success: (label) => `Bravo${NBSP}! ${capitalize(itIs(label))}${NBSP}! Tu connais ce mot.`,
  },
  en: {
    title: 'Dessine en anglais',
    caption: 'Dessine en anglais…',
    word: (label) => label.en,
    summaryWord: (label) => `${label.en} = ${withArticle(label)}`,
    say: (label) => speak(label.en, 'en-GB'),
    success: (label) => `Well done${NBSP}! «${NBSP}${label.en}${NBSP}», en français, ${itIs(label)}${NBSP}!`,
  },
};

function summaryTitle(results: readonly PracticeResult[]): { emoji: string; title: string } {
  const found = results.filter((result) => result.found).length;
  if (found === results.length) return { emoji: '🌟', title: `Parfait${NBSP}! ${found} mots sur ${found}${NBSP}!` };
  if (found === 0) return { emoji: '💪', title: `On réessaie${NBSP}? Tu vas y arriver${NBSP}!` };
  const words = found > 1 ? 'mots trouvés' : 'mot trouvé';
  return { emoji: '🎉', title: `Bravo${NBSP}! ${found} ${words} sur ${results.length}` };
}

/**
 * Activités sans chronomètre, en français ou en anglais : une série de SERIES_LENGTH mots, un à la
 * fois, au rythme de l'enfant, puis un bilan.
 */
const WordPracticePage: React.FC<{ readonly language: Language }> = ({ language }) => {
  const settings = SETTINGS[language];
  const session = useDrawingSession();
  const goHome = useGoHome();
  const { progress, dispatch: progressDispatch } = useProgress();
  const [practice, dispatch] = useReducer(practiceReducer, INITIAL_PRACTICE);
  const clearDrawing = session.dispatch;
  const labels = session.model.status === 'ready' ? session.model.classifier.labels : null;
  const learned = progress.learned[language];

  // Nouveau mot dès que le modèle est prêt, puis après chaque « Mot suivant » : jamais un mot
  // déjà vu dans la série, et d'abord les mots pas encore appris.
  useEffect(() => {
    if (!labels || practice.status !== 'waiting') return;
    const seen = new Set(practice.done.map((result) => result.target.id));
    const candidates = labels.filter((label) => !seen.has(label.id));
    clearDrawing({ type: 'clear' });
    dispatch({ type: 'newWord', target: pickOne(candidates, (label) => learned.includes(label.id)) });
  }, [labels, practice, learned, clearDrawing]);

  // Le mot est lu à voix haute une fois, quand il apparaît.
  const drawingTarget = practice.status === 'drawing' ? practice.target : null;
  useEffect(() => {
    if (drawingTarget) settings.say(drawingTarget);
  }, [drawingTarget, settings]);

  useEffect(() => {
    dispatch({ type: 'guesses', guesses: session.live.guesses });
  }, [session.live]);

  // Mot reconnu : vibration et mot ajouté à la progression.
  const succeeded = practice.status === 'success' ? practice.target : null;
  useEffect(() => {
    if (!succeeded) return;
    void celebrate();
    progressDispatch({ type: 'wordLearned', id: succeeded.id, language });
  }, [succeeded, language, progressDispatch]);

  const target = practice.status === 'drawing' || practice.status === 'success' ? practice.target : null;
  const hint = practice.status === 'drawing' ? hintFor(practice.target.id) : undefined;
  const lastWord = practice.done.length === SERIES_LENGTH - 1;
  const counter = (
    <p className="practice__count">
      Mots appris : <strong>{learned.length}</strong> / {labels?.length ?? WORD_COUNT}
    </p>
  );

  if (practice.status === 'finished') {
    const { emoji, title } = summaryTitle(practice.done);
    return (
      <IonPage>
        <AppHeader title={settings.title} />
        <IonContent className="ion-padding">
          <section className="practice__summary">
            <p className="practice__summary-emoji" aria-hidden="true">
              {emoji}
            </p>
            <h2 data-testid="practice-summary">{title}</h2>
            <ul className="practice__results" aria-label="Les mots de la série">
              {practice.done.map(({ target: word, found }) => (
                <li key={word.id} className={found ? 'practice__result--found' : undefined}>
                  <span aria-hidden="true">{found ? '✅' : '⏭️'}</span> {settings.summaryWord(word)}
                  <span className="visually-hidden">{found ? ' : trouvé' : ' : passé'}</span>
                </li>
              ))}
            </ul>
            {counter}
            <IonButton size="large" expand="block" onClick={() => dispatch({ type: 'restart' })}>
              Encore {SERIES_LENGTH} mots
            </IonButton>
            <IonButton size="large" expand="block" fill="outline" onClick={goHome}>
              Retour à l'accueil
            </IonButton>
          </section>
        </IonContent>
      </IonPage>
    );
  }

  return (
    <IonPage>
      <AppHeader title={settings.title} />
      <IonContent className="ion-padding">
        {target && (
          <TargetCard
            caption={`Mot ${wordNumber(practice)} / ${SERIES_LENGTH} · ${settings.caption}`}
            word={settings.word(target)}
            onSpeak={() => settings.say(target)}
          >
            {practice.status === 'drawing' && hint && !practice.hintShown && (
              <IonButton size="small" fill="outline" color="dark" onClick={() => dispatch({ type: 'showHint' })}>
                Un indice{NBSP}?
              </IonButton>
            )}
            {practice.status === 'drawing' && practice.hintShown && <p className="practice__hint">💡 {hint}</p>}
          </TargetCard>
        )}

        <DrawingBoard
          session={session}
          locked={practice.status !== 'drawing'}
          speech={succeeded ? settings.success(succeeded) : undefined}
          excited={succeeded ? true : undefined}
        />

        <div className="practice__footer">
          <IonButton
            size="large"
            expand="block"
            color={succeeded ? 'success' : 'medium'}
            fill={succeeded ? 'solid' : 'outline'}
            disabled={!target}
            onClick={() => dispatch({ type: 'next' })}
          >
            {succeeded ? (lastWord ? 'Voir mon bilan' : `Mot suivant${NBSP}!`) : 'Passer ce mot'}
          </IonButton>
          {counter}
        </div>
      </IonContent>
    </IonPage>
  );
};

export default WordPracticePage;
