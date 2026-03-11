import { randRange, circleRectCollide, clamp } from "./physics.js";
import { renderFrame } from "./render.js";

const THEME_PERIOD_MS = 70_000;

export function createFlappyEngine(canvas, callbacks) {
  const ctx = canvas.getContext("2d", { alpha: false });

  const cb = {
    onScore: callbacks?.onScore ?? (() => {}),
    onGameOver: callbacks?.onGameOver ?? (() => {}),
    onTheme: callbacks?.onTheme ?? (() => {}),
  };

  const view = { w: 0, h: 0 };
  let dpr = 1;

  let raf = 0;
  let running = false;

  let phase = "idle";
  let score = 0;

  let isNight = false;
  let themeStart = performance.now();

  const bird = {
    x: 0,
    y: 0,
    vy: 0,
    r: 16,
  };

  const cursor = {
    x: 0,
    y: 0,
    active: false,
  };

  const pipes = [];

  // OG-ish feel
  const GRAVITY = 1450;
  const FLAP_VY = -430;

  const BASE_SPEED = 300;
  const MAX_SPEED = 430;

  const BASE_SPACING = 300;
  const MIN_SPACING = 235;

  let lastGapY = null;
  let driftDir = Math.random() < 0.5 ? -1 : 1;

  let pipeW = 86;

  const isCoarsePointer =
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(pointer: coarse)").matches;

  function difficultyParams() {
    const baseGap = clamp(Math.floor(view.h * 0.20), 150, 200);
    const minGap = clamp(Math.floor(view.h * 0.155), 120, 160);
    const gapH = clamp(Math.floor(baseGap - score * 3.2), minGap, baseGap);

    const speed = clamp(BASE_SPEED + score * 3.0, BASE_SPEED, MAX_SPEED);

    const spacing = clamp(
      Math.floor(BASE_SPACING - score * 1.25),
      MIN_SPACING,
      BASE_SPACING
    );

    const margin = clamp(Math.floor(view.h * 0.095), 70, 120);

    const baseMaxDelta = clamp(Math.floor(view.h * 0.22), 180, 340);
    const maxDelta = clamp(baseMaxDelta + score * 4, 180, 440);

    const minShift = clamp(Math.floor(view.h * 0.045), 36, 80);

    return { gapH, speed, spacing, margin, maxDelta, minShift };
  }

  function resize() {
    dpr = Math.max(1, Math.round(window.devicePixelRatio || 1));
    const rect = canvas.getBoundingClientRect();

    view.w = Math.max(1, Math.floor(rect.width));
    view.h = Math.max(1, Math.floor(rect.height));

    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    bird.x = Math.floor(view.w * 0.28);
    if (phase === "idle") bird.y = Math.floor(view.h * 0.5);

    pipeW = clamp(Math.floor(view.w * 0.11), 70, 92);

    const { gapH, margin } = difficultyParams();
    const minY = margin;
    const maxY = Math.max(minY, view.h - margin - gapH);

    if (lastGapY == null) lastGapY = Math.floor((minY + maxY) / 2);
    lastGapY = clamp(lastGapY, minY, maxY);
  }

  function setThemeFromTime(now) {
    const t = (now - themeStart) % (THEME_PERIOD_MS * 2);
    const night = t >= THEME_PERIOD_MS;
    if (night !== isNight) {
      isNight = night;
      cb.onTheme(isNight);
    }
  }

  function resetWorld() {
    score = 0;
    cb.onScore(score);

    bird.x = Math.floor(view.w * 0.28);
    bird.y = Math.floor(view.h * 0.5);
    bird.vy = 0;

    pipes.length = 0;
    lastGapY = null;
    driftDir = Math.random() < 0.5 ? -1 : 1;

    const { spacing } = difficultyParams();
    const startX = view.w + 220;
    for (let i = 0; i < 5; i++) {
      pipes.push(makePipe(startX + i * spacing));
    }
  }

  function makePipe(x) {
    const { gapH, margin, maxDelta, minShift } = difficultyParams();

    const minY = margin;
    const maxY = Math.max(minY, view.h - margin - gapH);

    if (lastGapY == null) lastGapY = Math.floor((minY + maxY) / 2);

    const edgeZone = minShift * 1.2;
    if (lastGapY < minY + edgeZone) driftDir = 1;
    if (lastGapY > maxY - edgeZone) driftDir = -1;

    if (Math.random() < 0.22) driftDir *= -1;

    const step = randRange(minShift, maxDelta);
    let gapY = lastGapY + driftDir * step;
    gapY += randRange(-minShift * 0.35, minShift * 0.35);

    gapY = clamp(gapY, minY, maxY);

    if (Math.abs(gapY - lastGapY) < minShift) {
      const forcedDir = driftDir * -1;
      gapY = clamp(lastGapY + forcedDir * minShift, minY, maxY);
      driftDir = forcedDir;
    }

    const edgePad = 10;
    gapY = clamp(gapY, minY + edgePad, maxY - edgePad);

    lastGapY = gapY;

    return { x, w: pipeW, gapY, gapH, scored: false };
  }

  function flap() {
    if (phase !== "running") return;
    bird.vy = FLAP_VY;
  }

  // Spacebar control (desktop)
  function onKeyDown(e) {
    if (e.code === "Space") {
      e.preventDefault();
      if (phase === "idle") {
        startGame();
        flap();
        return;
      }
      if (phase === "gameover") {
        restart();
        flap();
        return;
      }
      flap();
    }
  }

  // Tap / click control (mobile + desktop)
  function onPointerDown(e) {
    if (e.cancelable) e.preventDefault();

    if (!isCoarsePointer) {
      const rect = canvas.getBoundingClientRect();
      cursor.x = e.clientX - rect.left;
      cursor.y = e.clientY - rect.top;
      cursor.active = true;
    }

    if (phase === "idle") {
      startGame();
      flap();
      return;
    }
    if (phase === "gameover") {
      restart();
      flap();
      return;
    }
    flap();
  }

  // Mouse move cursor only for non-mobile pointers
  function onPointerMove(e) {
    if (isCoarsePointer) return;
    const rect = canvas.getBoundingClientRect();
    cursor.x = e.clientX - rect.left;
    cursor.y = e.clientY - rect.top;
    cursor.active = true;
  }

  function onPointerLeave() {
    cursor.active = false;
  }

  function startGame() {
    phase = "running";
    resetWorld();
  }

  function restart() {
    phase = "running";
    resetWorld();
  }

  function gameOver() {
    if (phase !== "running") return;
    phase = "gameover";
    cb.onGameOver(score);
  }

  function step(now) {
    if (!running) return;

    setThemeFromTime(now);

    if (!step.last) step.last = now;
    const dtRaw = (now - step.last) / 1000;
    const dt = Math.max(0, Math.min(0.033, dtRaw));
    step.last = now;

    const { speed, spacing } = difficultyParams();

    if (phase === "running") {
      bird.vy += GRAVITY * dt;
      bird.y += bird.vy * dt;

      if (bird.y - bird.r < 0) {
        bird.y = bird.r;
        bird.vy = 0;
      }

      if (bird.y + bird.r > view.h) {
        bird.y = view.h - bird.r;
        gameOver();
      }

      for (const p of pipes) {
        p.x -= speed * dt;

        if (!p.scored && p.x + p.w < bird.x) {
          p.scored = true;
          score += 1;
          cb.onScore(score);
        }

        const topRect = { x: p.x, y: 0, w: p.w, h: p.gapY };
        const bottomY = p.gapY + p.gapH;
        const bottomRect = {
          x: p.x,
          y: bottomY,
          w: p.w,
          h: view.h - bottomY,
        };

        const hitTop = circleRectCollide(
          bird.x,
          bird.y,
          bird.r,
          topRect.x,
          topRect.y,
          topRect.w,
          topRect.h
        );

        const hitBottom = circleRectCollide(
          bird.x,
          bird.y,
          bird.r,
          bottomRect.x,
          bottomRect.y,
          bottomRect.w,
          bottomRect.h
        );

        if (hitTop || hitBottom) gameOver();
      }

      if (pipes.length && pipes[0].x + pipes[0].w < -40) {
        pipes.shift();
        const lastX = pipes[pipes.length - 1].x;
        pipes.push(makePipe(lastX + spacing));
      }
    }

    renderFrame(ctx, { bird, pipes, score, cursor }, view);
    raf = requestAnimationFrame(step);
  }

  function start() {
    if (running) return;
    running = true;

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("keydown", onKeyDown, { passive: false });

    // Pointer events work on desktop and modern mobile.
    canvas.addEventListener("pointerdown", onPointerDown, { passive: false });
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerleave", onPointerLeave);

    phase = "idle";
    resetWorld();
    phase = "idle";

    raf = requestAnimationFrame(step);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(raf);

    window.removeEventListener("resize", resize);
    window.removeEventListener("keydown", onKeyDown);

    canvas.removeEventListener("pointerdown", onPointerDown);
    canvas.removeEventListener("pointermove", onPointerMove);
    canvas.removeEventListener("pointerleave", onPointerLeave);
  }

  return { start, stop, startGame, restart };
}