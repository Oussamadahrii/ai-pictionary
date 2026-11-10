import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonPage,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { useCallback, useEffect, useReducer } from 'react';

import DrawingBoard from '../components/DrawingBoard';
import TargetCard from '../components/TargetCard';
import { pickOne } from '../game/words';
import { useDrawingSession } from '../hooks/useDrawingSession';
import { capitalize, itIs, withArticle } from '../ml/labels';
import type { Label } from '../ml/labels';
import { celebrate } from '../platform/haptics';
import { speak } from '../platform/speech';
import type { Language } from '../progress/progress';
import { useProgress } from '../progress/progressContext';
import { hintFor } from '../words/hints';
import { INITIAL_PRACTICE, practiceReducer } from '../words/practice';
import './WordPracticePage.css';

const NBSP = '\u00A0';

interface LanguageSettings {
  readonly title: string;
  readonly caption: string;
  readonly word: (label: Label) => string;
  readonly say: (label: Label) => void;
  readonly success: (label: Label) => string;
}

const SETTINGS: Record<Language, LanguageSettings> = {
  fr: {
    title: 'Apprends les mots',
    caption: 'Écoute, puis dessine…',
    word: withArticle,
    say: (label) => speak(withArticle(label), 'fr-FR'),
    success: (label) => `Bravo${NBSP}! ${capitalize(itIs(label))}${NBSP}! Tu connais ce mot.`,
  },
  en: {
    title: 'Dessine en anglais',
    caption: 'Dessine en anglais…',
    word: (label) => label.en,
    say: (label) => speak(label.en, 'en-GB'),
    success: (label) => `Well done${NBSP}! «${NBSP}${label.en}${NBSP}», en français, ${itIs(label)}${NBSP}!`,
  },
};

/** Activités sans chronomètre : un mot à la fois, au rythme de l'enfant, en français ou en anglais. */
const WordPracticePage: React.FC<{ readonly language: Language }> = ({ language }) => {
  const settings = SETTINGS[language];
  const session = useDrawingSession();
  const { progress, dispatch: progressDispatch } = useProgress();
  const [practice, dispatch] = useReducer(practiceReducer, INITIAL_PRACTICE);
  const clearDrawing = session.dispatch;
  const labels = session.model.status === 'ready' ? session.model.classifier.labels : null;
  const learned = progress.learned[language];

  const nextWord = useCallback(
    (previous: Label | null) => {
      if (!labels) return;
      // On propose d'abord les mots pas encore appris, et jamais deux fois le même d'affilée.
      const target = pickOne(labels, (label) => learned.includes(label.id) || label.id === previous?.id);
      clearDrawing({ type: 'clear' });
      dispatch({ type: 'newWord', target });
      settings.say(target);
    },
    [labels, learned, settings, clearDrawing],
  );

  // Premier mot dès que le modèle est prêt.
  useEffect(() => {
    if (practice.status === 'waiting') nextWord(null);
  }, [practice.status, nextWord]);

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

  const target = practice.status === 'waiting' ? null : practice.target;
  const hint = practice.status === 'drawing' ? hintFor(practice.target.id) : undefined;

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton defaultHref="/accueil" text="" />
          </IonButtons>
          <IonTitle>{settings.title}</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent className="ion-padding">
        {target && (
          <TargetCard caption={settings.caption} word={settings.word(target)} onSpeak={() => settings.say(target)}>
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
            onClick={() => nextWord(target)}
          >
            {succeeded ? `Mot suivant${NBSP}!` : 'Passer ce mot'}
          </IonButton>
          <p className="practice__count">
            Mots appris : <strong>{learned.length}</strong> / {labels?.length ?? 50}
          </p>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default WordPracticePage;
