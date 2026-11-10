import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.oussamadahri.aipictionary',
  appName: 'AI Pictionary',
  webDir: 'dist',
  plugins: {
    SystemBars: {
      // « LIGHT » = style pour fond clair : heure et icônes en foncé, lisibles sur le fond crème.
      style: 'LIGHT',
      // index.html déclare viewport-fit=cover : on l'annonce d'emblée pour éviter un saut de mise en page.
      initialViewportFitValueHint: 'cover',
    },
  },
};

export default config;
