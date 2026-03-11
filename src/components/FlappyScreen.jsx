import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFlappyEngine } from "../game/engine.js";

const HS_KEY = "bwFlappyHighScore";

function readHighScore() {
  const n = Number(localStorage.getItem(HS_KEY) || "0");
  return Number.isFinite(n) ? n : 0;
}

function writeHighScore(v) {
  localStorage.setItem(HS_KEY, String(v));
}

export default function FlappyScreen() {
  const canvasRef = useRef(null);
  const engineRef = useRef(null);

  const [phase, setPhase] = useState("idle"); // idle | running | gameover
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(readHighScore());
  const [isNight, setIsNight] = useState(false);

  const onScore = useCallback((s) => setScore(s), []);
  const onTheme = useCallback((night) => setIsNight(night), []);

  const onGameOver = useCallback((finalScore) => {
    setPhase("gameover");
    setScore(finalScore);
    setHighScore((prev) => {
      const best = Math.max(prev, finalScore);
      writeHighScore(best);
      return best;
    });
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = createFlappyEngine(canvas, {
      onScore,
      onGameOver,
      onTheme,
    });

    engineRef.current = engine;
    engine.start();

    return () => engine.stop();
  }, [onScore, onGameOver, onTheme]);

  const startGame = useCallback(() => {
    setPhase("running");
    setScore(0);
    engineRef.current?.startGame();
  }, []);

  const restart = useCallback(() => {
    setPhase("running");
    setScore(0);
    engineRef.current?.restart();
  }, []);

  const hud = useMemo(() => {
    return (
      <div className="hud">
        <div className="hudRow">
          Score: <b>{score}</b> | High: <b>{highScore}</b>
        </div>
        <div className="hudSmall">
          Theme: <b>{isNight ? "Night" : "Day"}</b> | Space
          to flap
        </div>
      </div>
    );
  }, [score, highScore, isNight]);

  return (
    <div className={"appWrap" + (isNight ? " night" : "")}>
      {hud}

      <div className="gameStage">
        <canvas ref={canvasRef} />
      </div>

      {phase !== "running" ? (
        <div className="overlay">
          <div className="panel">
            <h1 className="title">FLAPPY BALL</h1>

            {phase === "idle" ? (
              <p className="subtitle">
                Black and White flappy chaos.
                <br />
                Space to flap. Do not touch pillars.
                <br />
                Designed By: Khandakar Mahin
              </p>
            ) : (
              <p className="subtitle">
                Game over.
                <br />
                Your score: <b>{score}</b>
              </p>
            )}

            <div className="btnRow">
              {phase === "idle" ? (
                <button className="btn" onClick={startGame}>
                  START
                </button>
              ) : (
                <button className="btn" onClick={restart}>
                  RESTART
                </button>
              )}
            </div>

            
          </div>
        </div>
      ) : null}
    </div>
  );
}