import type { Guess } from '../ml/guesses';
import './GuessBars.css';

interface GuessBarsProps {
  readonly guesses: readonly Guess[];
}

const COLORS = ['primary', 'secondary', 'warning'] as const;

/** Le top-3 de l'IA sous forme de barres : on voit ce qu'elle hésite à répondre. */
const GuessBars: React.FC<GuessBarsProps> = ({ guesses }) => (
  <ol className="guess-bars" aria-label="Ce que l'IA pense voir">
    {guesses.map(({ label, probability }, rank) => {
      const percent = Math.round(probability * 100);
      return (
        <li key={label.id} className="guess-bars__item">
          <span className="guess-bars__name">{label.fr}</span>
          <span className="guess-bars__track">
            <span
              className="guess-bars__fill"
              style={{ width: `${percent}%`, background: `var(--ion-color-${COLORS[rank]})` }}
            />
          </span>
          <span className="guess-bars__percent">{percent}&nbsp;%</span>
        </li>
      );
    })}
  </ol>
);

export default GuessBars;
