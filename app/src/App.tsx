import { IonApp, IonRouterOutlet, setupIonicReact } from '@ionic/react';
import { IonReactRouter } from '@ionic/react-router';
import { Navigate, Route } from 'react-router-dom';

import FreeDrawPage from './pages/FreeDrawPage';
import GamePage from './pages/GamePage';
import HomePage from './pages/HomePage';
import ProgressPage from './pages/ProgressPage';
import WordPracticePage from './pages/WordPracticePage';
import { ProgressProvider } from './progress/ProgressProvider';

/* Core CSS required for Ionic components to work properly */
import '@ionic/react/css/core.css';

/* Basic CSS for apps built with Ionic */
import '@ionic/react/css/normalize.css';
import '@ionic/react/css/structure.css';
import '@ionic/react/css/typography.css';

/* Optional CSS utils that can be commented out */
import '@ionic/react/css/padding.css';
import '@ionic/react/css/float-elements.css';
import '@ionic/react/css/text-alignment.css';
import '@ionic/react/css/text-transformation.css';
import '@ionic/react/css/flex-utils.css';
import '@ionic/react/css/display.css';

/* Pas de mode sombre : le thème enfantin est volontairement clair et coloré. */

/* Theme variables */
import './theme/variables.css';

setupIonicReact();

const App: React.FC = () => (
  <IonApp>
    <ProgressProvider>
      <IonReactRouter>
        <IonRouterOutlet>
          <Route path="/accueil" element={<HomePage />} />
          <Route path="/dessin" element={<FreeDrawPage />} />
          <Route path="/jeu" element={<GamePage />} />
          <Route path="/mots" element={<WordPracticePage language="fr" />} />
          <Route path="/anglais" element={<WordPracticePage language="en" />} />
          <Route path="/progression" element={<ProgressPage />} />
          <Route path="*" element={<Navigate to="/accueil" replace />} />
        </IonRouterOutlet>
      </IonReactRouter>
    </ProgressProvider>
  </IonApp>
);

export default App;
