import { IonButton, IonIcon } from '@ionic/react';
import { volumeHigh } from 'ionicons/icons';
import type { ReactNode } from 'react';

import { canSpeak } from '../platform/speech';
import './TargetCard.css';

interface TargetCardProps {
  /** Petite ligne au-dessus du mot (« Dessine… », « Manche 2 / 6 »…). */
  readonly caption: string;
  readonly word: string;
  /** Lecture du mot à voix haute ; le bouton 🔊 n'apparaît que si la synthèse vocale existe. */
  readonly onSpeak?: () => void;
  readonly children?: ReactNode;
}

/** Le mot que l'enfant doit dessiner, en grand. */
const TargetCard: React.FC<TargetCardProps> = ({ caption, word, onSpeak, children }) => (
  <section className="target-card" aria-live="polite">
    <p className="target-card__caption">{caption}</p>
    <div className="target-card__word-row">
      <h2 className="target-card__word" data-testid="target-word">
        {word}
      </h2>
      {onSpeak && canSpeak() && (
        <IonButton fill="clear" size="large" onClick={onSpeak} aria-label="Écouter le mot">
          <IonIcon slot="icon-only" icon={volumeHigh} />
        </IonButton>
      )}
    </div>
    {children}
  </section>
);

export default TargetCard;
