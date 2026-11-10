import React from 'react';
import { createRoot } from 'react-dom/client';

import App from './App';
import { listenToHardwareBackButton } from './platform/backButton';

// Police embarquée dans l'app (et non chargée depuis Google Fonts) : elle s'affiche hors ligne,
// et aucune requête ne part vers un service tiers. Seul l'alphabet latin est inclus.
import '@fontsource/fredoka/latin-400.css';
import '@fontsource/fredoka/latin-500.css';
import '@fontsource/fredoka/latin-600.css';
import '@fontsource/fredoka/latin-700.css';

// Android : le bouton « retour » passe par Ionic, et chaque écran décide de son effet.
listenToHardwareBackButton();

const container = document.getElementById('root');
const root = createRoot(container!);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
