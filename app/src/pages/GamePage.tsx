import { IonButton, IonContent, IonPage, IonProgressBar } from '@ionic/react';
import { useEffect, useReducer, useRef, useState } from 'react';

import AppHeader from '../components/AppHeader';
import type { LeaveConfirmation } from '../components/AppHeader';
import DrawingBoard from '../components/DrawingBoard';
import StrokesThumbnail from '../components/StrokesThumbnail';
import TargetCard from '../components/TargetCard';
import { INITIAL_GAME, MAX_SCORE, ROUNDS, ROUND_MS, currentTarget, gameReducer, totalScore } from '../game/game';
import type { RoundResult } from '../game/game';
import { pickDistinct } from '../game/words';
import { modelSpeech, useDrawingSession } from '../hooks/useDrawingSession';
import { useGoHome } from '../hooks/useGoHome';
import { capitalize, itIs, withArticle } from '../ml/labels';
import { celebrate } from '../platform/haptics';
import { speak } from '../platform/speech';
import { useProgress } from '../progress/progressContext';
import './GamePage.css';

const NBSP = '\u00A0';
const TICK_MS = 100;

const LEAVE_GAME: LeaveConfirmation = {
  header: `Tu veux arrêter la partie${NBSP}?`,
  message: 'Les points de cette partie ne seront pas gardés.',
};

function roundOverSpeech(result: RoundResult): string {
  if (result.won) return `Bravo${NBSP}! ${capitalize(itIs(result.target))}${NBSP}! +${result.points} points`;
  return result.aiGuess
    ? `Le temps est écoulé${NBSP}! J'ai cru voir ${withArticle(result.aiGuess.label)}.`
    : `Le temps est écoulé${NBSP}! Je n'ai rien reconnu cette fois.`;
}

/** « Devine mon dessin » : 6 mots imposés, 20 secondes chacun, l'IA doit les reconnaître. */
const GamePage: React.FC = () => {
  const session = useDrawingSession();
  const { progress, dispatch: progressDispatch } = useProgress();
  const [game, dispatch] = useReducer(gameReducer, INITIAL_GAME);
  // Meilleur score d'avant la partie, pour annoncer un éventuel record sur l'écran de fin.
  const [previousBest, setPreviousBest] = useState(0);
  // Chronomètre en pause pendant que l'enfant répond à « Tu veux arrêter la partie ? ».
  const [paused, setPaused] = useState(false);
  const goHome = useGoHome();

  // Le chronomètre lit le dessin le plus récent sans redémarrer à chaque trait.
  const strokes = useRef(session.drawing.strokes);
  useEffect(() => {
    strokes.current = session.drawing.strokes;
  }, [session.drawing.strokes]);

  const playing = game.phase === 'playing';
  useEffect(() => {
    if (!playing || paused) return;
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      dispatch({ type: 'tick', elapsedMs: now - last, strokes: strokes.current });
      last = now;
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [playing, paused]);

  // Chaque nouvelle réponse de l'IA est transmise au jeu, qui décide si la manche est gagnée.
  useEffect(() => {
    dispatch({ type: 'guesses', guesses: session.live.guesses, strokes: strokes.current });
  }, [session.live]);

  const lastResult = game.phase === 'roundOver' ? game.results[game.results.length - 1] : null;
  useEffect(() => {
    if (lastResult?.won) void celebrate();
  }, [lastResult]);

  const labels = session.model.status === 'ready' ? session.model.classifier.labels : null;
  const target = currentTarget(game);

  const start = () => {
    if (!labels) return;
    session.dispatch({ type: 'clear' });
    dispatch({ type: 'start', words: pickDistinct(labels, ROUNDS) });
  };

  const next = () => {
    if (game.phase === 'roundOver' && game.results.length === ROUNDS) {
      setPreviousBest(progress.bestScore);
      progressDispatch({ type: 'gameFinished', score: totalScore(game.results), results: game.results });
    }
    session.dispatch({ type: 'clear' });
    dispatch({ type: 'next' });
  };

  return (
    <IonPage>
      <AppHeader
        title="Devine mon dessin"
        confirmLeave={playing || game.phase === 'roundOver' ? LEAVE_GAME : undefined}
        onConfirmOpenChange={setPaused}
      />
      <IonContent className="ion-padding">
        {game.phase === 'intro' && (
          <section className="game__panel">
            <p className="game__emoji" aria-hidden="true">
              ⏱️
            </p>
            <h2>Prêt pour le défi{NBSP}?</h2>
            <p>
              Tu as <strong>{ROUNDS} mots</strong> à dessiner, et <strong>{ROUND_MS / 1000} secondes</strong> pour
              chacun. Plus l'IA devine vite, plus tu gagnes de points{NBSP}!
            </p>
            {progress.bestScore > 0 && <p className="game__best">Ton record : {progress.bestScore} points</p>}
            <IonButton size="large" expand="block" disabled={!labels} onClick={start}>
              {labels ? `C'est parti${NBSP}!` : modelSpeech(session.model, '')}
            </IonButton>
          </section>
        )}

        {(game.phase === 'playing' || game.phase === 'roundOver') && (
          <>
            <TargetCard
              caption={`Manche ${game.results.length + (playing ? 1 : 0)} / ${ROUNDS} · Dessine…`}
              word={withArticle((target ?? lastResult?.target)!)}
              onSpeak={target ? () => speak(withArticle(target), 'fr-FR') : undefined}
            >
              {playing && (
                <div className="game__timer">
                  <IonProgressBar
                    value={game.timeLeftMs / ROUND_MS}
                    color={game.timeLeftMs < 5_000 ? 'danger' : 'primary'}
                  />
                  <span data-testid="time-left">
                    {Math.ceil(game.timeLeftMs / 1000)}
                    {NBSP}s
                  </span>
                </div>
              )}
            </TargetCard>

            <DrawingBoard
              session={session}
              locked={!playing}
              speech={lastResult ? roundOverSpeech(lastResult) : undefined}
              excited={lastResult ? lastResult.won : undefined}
              showGuesses={playing}
            />

            {lastResult && (
              <IonButton className="game__next" size="large" expand="block" onClick={next}>
                {game.results.length < ROUNDS ? 'Manche suivante' : 'Voir mes résultats'}
              </IonButton>
            )}
          </>
        )}

        {game.phase === 'finished' && (
          <section className="game__panel">
            <p className="game__emoji" aria-hidden="true">
              {game.score > previousBest && game.score > 0 ? '🏆' : '🎉'}
            </p>
            <h2 data-testid="final-score">
              {game.score} / {MAX_SCORE} points
            </h2>
            {game.score > previousBest && game.score > 0 ? (
              <p className="game__best">Nouveau record{NBSP}!</p>
            ) : (
              <p className="game__best">Ton record : {progress.bestScore} points</p>
            )}

            <ul className="game__recap" aria-label="Tes dessins">
              {game.results.map((result) => (
                <li key={result.target.id} className={result.won ? 'game__recap-item--won' : undefined}>
                  <StrokesThumbnail strokes={result.strokes} label={`Ton dessin : ${result.target.fr}`} />
                  <strong>
                    {result.won ? '✅' : '❌'} {result.target.fr}
                  </strong>
                  <span>
                    {result.aiGuess
                      ? `L'IA a vu : ${result.aiGuess.label.fr} (${Math.round(result.aiGuess.probability * 100)}${NBSP}%)`
                      : "L'IA n'a rien vu"}
                  </span>
                </li>
              ))}
            </ul>

            <IonButton size="large" expand="block" onClick={start}>
              Rejouer
            </IonButton>
            <IonButton size="large" expand="block" fill="outline" onClick={goHome}>
              Retour à l'accueil
            </IonButton>
          </section>
        )}
      </IonContent>
    </IonPage>
  );
};

export default GamePage;
