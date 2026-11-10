import './AiBubble.css';

interface AiBubbleProps {
  readonly speech: string;
  /** Vrai quand l'IA est sûre d'elle : la mascotte se réjouit. */
  readonly excited?: boolean;
}

/** La mascotte de l'IA et sa bulle de dialogue. */
const AiBubble: React.FC<AiBubbleProps> = ({ speech, excited = false }) => (
  <div className={`ai-bubble${excited ? ' ai-bubble--excited' : ''}`}>
    <span className="ai-bubble__mascot" aria-hidden="true">
      {excited ? '🤩' : '🤖'}
    </span>
    {/* aria-live : les lecteurs d'écran annoncent chaque nouvelle phrase de l'IA. */}
    <p className="ai-bubble__speech" aria-live="polite" data-testid="ai-speech">
      {speech}
    </p>
  </div>
);

export default AiBubble;
