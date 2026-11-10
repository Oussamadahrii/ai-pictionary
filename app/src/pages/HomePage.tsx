import { IonContent, IonPage, IonRouterLink } from '@ionic/react';

import './HomePage.css';

interface Activity {
  readonly emoji: string;
  readonly title: string;
  readonly description: string;
  /** Absent : l'activité arrive bientôt. */
  readonly path?: string;
}

const ACTIVITIES: readonly Activity[] = [
  {
    emoji: '🎨',
    title: 'Dessin libre',
    description: "Dessine ce que tu veux, l'IA devine\u00A0!",
    path: '/dessin',
  },
  { emoji: '⏱️', title: 'Devine mon dessin', description: 'Six mots, vingt secondes chacun.', path: '/jeu' },
  { emoji: '📚', title: 'Apprends les mots', description: 'Écoute un mot, puis dessine-le.', path: '/mots' },
  { emoji: '🌍', title: 'Dessine en anglais', description: 'Un mot en anglais, à toi de jouer.', path: '/anglais' },
  { emoji: '⭐', title: 'Ma progression', description: 'Tes mots appris et tes badges.', path: '/progression' },
];

/** Accueil de la plateforme : une grande tuile par activité. */
const HomePage: React.FC = () => (
  <IonPage>
    <IonContent className="ion-padding app-no-header">
      <header className="home__header">
        <h1 className="home__title">
          Coucou&nbsp;! <span aria-hidden="true">👋</span>
        </h1>
        <p className="home__subtitle">Prêt à dessiner avec l'IA&nbsp;?</p>
      </header>

      <nav className="home__activities" aria-label="Activités">
        {ACTIVITIES.map(({ emoji, title, description, path }) => {
          const content = (
            <>
              <span className="home__emoji" aria-hidden="true">
                {emoji}
              </span>
              <span className="home__activity-title">{title}</span>
              <span className="home__activity-description">{path ? description : 'Bientôt\u00A0!'}</span>
            </>
          );
          return path ? (
            // ion-router-link isole son contenu (Shadow DOM) : la mise en page de la tuile se fait
            // donc sur un élément à l'intérieur du lien, et non sur le lien lui-même.
            <IonRouterLink key={title} routerLink={path} className="home__link">
              <span className="home__activity">{content}</span>
            </IonRouterLink>
          ) : (
            <div key={title} className="home__activity home__activity--soon" aria-disabled="true">
              {content}
            </div>
          );
        })}
      </nav>
    </IonContent>
  </IonPage>
);

export default HomePage;
