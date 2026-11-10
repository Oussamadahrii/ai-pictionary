import { IonContent, IonPage, IonRouterLink, useIonToast } from '@ionic/react';
import { useCallback, useRef } from 'react';

import { useHardwareBack } from '../hooks/useHardwareBack';
import { useViewActive } from '../hooks/useViewActive';
import { exitApp } from '../platform/backButton';
import { WORD_COUNT, badges } from '../progress/progress';
import { useProgress } from '../progress/progressContext';
import './HomePage.css';

/** Délai pour le second appui sur « retour » qui ferme l'app (comme la plupart des apps Android). */
const EXIT_DELAY_MS = 2000;

interface Activity {
  readonly emoji: string;
  readonly title: string;
  readonly description: string;
  readonly path: string;
  /** featured : l'activité phare, mise en avant ; wide : tuile en longueur. */
  readonly variant?: 'featured' | 'wide';
}

const ACTIVITIES: readonly Activity[] = [
  {
    emoji: '⏱️',
    title: 'Devine mon dessin',
    description: "Six mots, vingt secondes chacun. Fais deviner l'IA\u00A0!",
    path: '/jeu',
    variant: 'featured',
  },
  { emoji: '📚', title: 'Apprends les mots', description: 'Écoute un mot, puis dessine-le.', path: '/mots' },
  { emoji: '🌍', title: 'Dessine en anglais', description: 'Un mot en anglais, à toi de jouer.', path: '/anglais' },
  {
    emoji: '🎨',
    title: 'Dessin libre',
    description: "Dessine ce que tu veux, l'IA devine\u00A0!",
    path: '/dessin',
    variant: 'wide',
  },
];

/** Sur Android, « retour » sur l'accueil : un premier appui prévient, le second ferme l'app. */
function useDoubleBackToExit(): void {
  const [presentToast] = useIonToast();
  const lastPress = useRef(0);
  const onBack = useCallback(() => {
    const now = Date.now();
    if (now - lastPress.current < EXIT_DELAY_MS) {
      exitApp();
      return;
    }
    lastPress.current = now;
    void presentToast({ message: 'Appuie encore une fois pour quitter', duration: EXIT_DELAY_MS, position: 'bottom' });
  }, [presentToast]);
  useHardwareBack(useViewActive(), onBack);
}

/** Accueil de la plateforme : la progression en un coup d'œil, puis une tuile par activité. */
const HomePage: React.FC = () => {
  const { progress } = useProgress();
  useDoubleBackToExit();

  const allBadges = badges(progress, WORD_COUNT);
  const stats = [
    { value: String(progress.learned.fr.length), label: progress.learned.fr.length > 1 ? 'mots' : 'mot' },
    { value: String(progress.bestScore), label: 'record' },
    { value: `${allBadges.filter((badge) => badge.earned).length}/${allBadges.length}`, label: 'badges' },
  ];

  return (
    <IonPage>
      <IonContent className="ion-padding app-no-header">
        <header className="home__header">
          <h1 className="home__title">
            Coucou&nbsp;! <span aria-hidden="true">👋</span>
          </h1>
          <p className="home__subtitle">Prêt à dessiner avec l'IA&nbsp;?</p>
        </header>

        <div className="home__layout">
          {/* ion-router-link isole son contenu (Shadow DOM) : la mise en page se fait donc sur un
              élément à l'intérieur du lien, et non sur le lien lui-même. */}
          <IonRouterLink routerLink="/progression" className="home__link">
            <span className="home__progress" data-testid="home-progress">
              <span className="home__progress-title">
                <span aria-hidden="true">⭐</span> Ma progression
              </span>
              <span className="home__stats">
                {stats.map(({ value, label }) => (
                  <span key={label} className="home__stat">
                    <strong>{value}</strong> {label}
                  </span>
                ))}
              </span>
              <span className="home__chevron" aria-hidden="true">
                ›
              </span>
            </span>
          </IonRouterLink>

          <nav className="home__activities" aria-label="Activités">
            {ACTIVITIES.map(({ emoji, title, description, path, variant }) => (
              <IonRouterLink
                key={title}
                routerLink={path}
                className={`home__link${variant ? ` home__link--${variant}` : ''}`}
              >
                <span className={`home__activity${variant ? ` home__activity--${variant}` : ''}`}>
                  <span className="home__emoji" aria-hidden="true">
                    {emoji}
                  </span>
                  <span className="home__activity-text">
                    <span className="home__activity-title">{title}</span>
                    <span className="home__activity-description">{description}</span>
                  </span>
                  {variant === 'featured' && (
                    <span className="home__play" aria-hidden="true">
                      Jouer ▶
                    </span>
                  )}
                </span>
              </IonRouterLink>
            ))}
          </nav>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default HomePage;
