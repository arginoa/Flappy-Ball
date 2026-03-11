import { clamp } from "./physics.js";

function drawText(ctx, text, x, y) {
  ctx.save();
  ctx.fillStyle = "#000000";
  ctx.font =
    "700 16px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function renderFrame(ctx, state, view) {
  const { bird, pipes, score, cursor } = state;

  const bg = "#ffffff";
  const fg = "#000000";

  ctx.clearRect(0, 0, view.w, view.h);

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, view.w, view.h);

  ctx.save();
  ctx.globalAlpha = 0.08;
  ctx.strokeStyle = fg;
  ctx.lineWidth = 1;
  const step = 70;
  for (let x = 0; x <= view.w; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, view.h);
    ctx.stroke();
  }
  for (let y = 0; y <= view.h; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(view.w, y);
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.fillStyle = fg;
  for (const p of pipes) {
    ctx.fillRect(p.x, 0, p.w, p.gapY);
    const bottomY = p.gapY + p.gapH;
    ctx.fillRect(p.x, bottomY, p.w, view.h - bottomY);
  }
  ctx.restore();

  ctx.save();
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.arc(bird.x, bird.y, bird.r, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = clamp(bird.r * 0.2, 2, 6);
  ctx.strokeStyle = bg;
  ctx.stroke();
  ctx.restore();

  drawText(ctx, `score ${score}`, 16, view.h - 18);

  if (cursor.active) {
    ctx.save();
    ctx.strokeStyle = fg;
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 2;

    const x = cursor.x;
    const y = cursor.y;

    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x - 18, y);
    ctx.lineTo(x - 6, y);
    ctx.moveTo(x + 6, y);
    ctx.lineTo(x + 18, y);
    ctx.moveTo(x, y - 18);
    ctx.lineTo(x, y - 6);
    ctx.moveTo(x, y + 6);
    ctx.lineTo(x, y + 18);
    ctx.stroke();

    ctx.restore();
  }
}