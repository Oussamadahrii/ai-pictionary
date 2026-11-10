import { IonBackButton, IonButtons, IonContent, IonHeader, IonPage, IonTitle, IonToolbar } from '@ionic/react';
import { useEffect, useState } from 'react';

import { getClassifier } from '../ml/classifier';
import type { Label } from '../ml/labels';
import { badges } from '../progress/progress';
import { useProgress } from '../progress/progressContext';
import './ProgressPage.css';

/** Nombre de mots si le modèle n'est pas encore chargé (cohérent avec ml/categories.txt). */
const DEFAULT_TOTAL = 50;

/** « Ma progression » : mots appris, meilleur score et badges. */
const ProgressPage: React.FC = () => {
  const { progress } = useProgress();
  // Les noms français des mots viennent des labels du modèle.
  const [labels, setLabels] = useState<readonly Label[]>([]);
  useEffect(() => {
    let active = true;
    getClassifier()
      .then((classifier) => active && setLabels(classifier.labels))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const total = labels.length || DEFAULT_TOTAL;
  const nameOf = (id: string) => labels.find((label) => label.id === id)?.fr ?? id;
  const counters = [
    { emoji: '📚', value: `${progress.learned.fr.length} / ${total}`, label: 'mots appris' },
    { emoji: '🌍', value: `${progress.learned.en.length} / ${total}`, label: 'mots en anglais' },
    { emoji: '🏅', value: String(progress.bestScore), label: 'meilleur score' },
    { emoji: '🎮', value: String(progress.gamesPlayed), label: 'parties jouées' },
  ];

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton defaultHref="/accueil" text="" />
          </IonButtons>
          <IonTitle>Ma progression</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent className="ion-padding">
        <ul className="progress__counters">
          {counters.map(({ emoji, value, label }) => (
            <li key={label}>
              <span aria-hidden="true">{emoji}</span>
              <strong>{value}</strong>
              {label}
            </li>
          ))}
        </ul>

        <h2 className="progress__title">Mes badges</h2>
        <ul className="progress__badges">
          {badges(progress, total).map((badge) => (
            <li key={badge.id} className={badge.earned ? 'progress__badge--earned' : undefined}>
              <span className="progress__badge-emoji" aria-hidden="true">
                {badge.earned ? badge.emoji : '🔒'}
              </span>
              <strong>{badge.title}</strong>
              <span>{badge.description}</span>
              <span className="visually-hidden">{badge.earned ? 'Badge gagné' : 'Pas encore gagné'}</span>
            </li>
          ))}
        </ul>

        <h2 className="progress__title">Mes mots</h2>
        {progress.learned.fr.length === 0 ? (
          <p className="progress__empty">Fais deviner un mot à l'IA pour commencer ta collection&nbsp;!</p>
        ) : (
          <ul className="progress__words">
            {progress.learned.fr.map((id) => (
              <li key={id}>
                {nameOf(id)}
                {progress.learned.en.includes(id) && <span title="Aussi appris en anglais"> 🌍</span>}
              </li>
            ))}
          </ul>
        )}
      </IonContent>
    </IonPage>
  );
};

export default ProgressPage;
