// Title, debrief, loss and pause/help screens, drawn over the live scene
// so the aurora valley is always behind the words. Button rectangles are
// exported for the click handler — what you see is exactly what you hit.

import { VIEW, PALETTE } from './config.js';
import { finalGrade } from './state.js';
import { formatTime } from './instruments.js';

export const TITLE_BUTTONS = {
  start: { x: 490, y: 556, w: 300, h: 62 },
  calm: { x: 392, y: 486, w: 228, h: 50 },
  blizzard: { x: 660, y: 486, w: 228, h: 50 },
};
export const END_BUTTONS = {
  again: { x: 490, y: 634, w: 300, h: 60 },
};

export function hitButton(button, click) {
  return click && click.x >= button.x && click.x <= button.x + button.w
    && click.y >= button.y && click.y <= button.y + button.h;
}

function veil(ctx, alpha = 0.42) {
  ctx.fillStyle = `rgba(5,9,24,${alpha})`;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}

function card(ctx, x, y, w, h, r = 18) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = 'rgba(11,18,38,0.90)';
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function button(ctx, rect, label, active, accent = PALETTE.auroraGreen, fontPx = 25) {
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 14);
  ctx.fillStyle = active ? accent : 'rgba(22,34,62,0.92)';
  ctx.fill();
  ctx.strokeStyle = active ? '#d8ffef' : PALETTE.panelEdge;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.fillStyle = active ? '#06281a' : PALETTE.hudText;
  ctx.font = `800 ${fontPx}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 9);
}

export function drawTitle(ctx, state) {
  veil(ctx, 0.30);
  ctx.textAlign = 'center';
  // Eyebrow + huge name with an aurora underline.
  ctx.fillStyle = PALETTE.auroraTeal;
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText('P O L A R   N I G H T   R E S C U E   S E R V I C E', VIEW.w / 2, 74);
  ctx.shadowColor = 'rgba(61,255,176,0.55)';
  ctx.shadowBlur = 26;
  ctx.fillStyle = '#f2f8ff';
  ctx.font = '900 96px system-ui, sans-serif';
  ctx.fillText('AURORA RESCUE', VIEW.w / 2, 168);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.auroraGreen;
  ctx.font = '800 34px system-ui, sans-serif';
  ctx.fillText('极 光 救 援', VIEW.w / 2, 216);
  const grad = ctx.createLinearGradient(340, 0, 940, 0);
  grad.addColorStop(0, 'rgba(155,92,255,0)');
  grad.addColorStop(0.5, PALETTE.auroraGreen);
  grad.addColorStop(1, 'rgba(34,211,197,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(340, 232, 600, 4);

  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '600 23px system-ui, sans-serif';
  ctx.fillText('A distress flare burns over the stranded camp. One ski-plane, one polar night, three jobs.', VIEW.w / 2, 272);

  // The three missions in one glance.
  const missions = [
    ['①', 'AURORA RINGS', 'Thread 5 glowing rings\nin order over the lake', PALETTE.auroraGreen],
    ['②', 'SUPPLY DROP', 'Release the crate into\nthe flare circle — SPACE', PALETTE.flare],
    ['③', 'ICE LANDING', 'Bring her home to the\ntorch-lit strip, gently', PALETTE.needle],
  ];
  missions.forEach(([num, name, desc, colour], i) => {
    const x = 212 + i * 292;
    card(ctx, x, 296, 268, 158);
    ctx.fillStyle = colour;
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.fillText(num, x + 134, 352);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.fillText(name, x + 134, 388);
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '600 18px system-ui, sans-serif';
    desc.split('\n').forEach((line, j) => ctx.fillText(line, x + 134, 416 + j * 24));
  });

  // Difficulty choice: wind is the difference.
  button(ctx, TITLE_BUTTONS.calm, 'CALM · light wind', state.difficulty === 'calm', PALETTE.auroraGreen, 21);
  button(ctx, TITLE_BUTTONS.blizzard, 'BLIZZARD · hard wind', state.difficulty === 'blizzard', PALETTE.auroraViolet, 21);
  button(ctx, TITLE_BUTTONS.start, '▶  START ENGINE', true);

  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText('W/S throttle · ←/→ or A/D bank · ↑/↓ pitch · mouse steers · SPACE drop · C camera · M mute · ? help', VIEW.w / 2, 656);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText('Mind the stall, watch the fuel, and grease the landing. Enter also starts.', VIEW.w / 2, 686);
}

export function drawDebrief(ctx, state) {
  veil(ctx, 0.46);
  const { total, grade, timeBonus } = finalGrade(state);
  const p = state.plane;
  card(ctx, 300, 66, 680, 556);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.auroraGreen;
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.fillText('RESCUE COMPLETE', VIEW.w / 2, 118);
  ctx.fillStyle = '#f2f8ff';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText(state.outcome.title, VIEW.w / 2, 172);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '600 19px system-ui, sans-serif';
  wrapText(ctx, state.outcome.detail, VIEW.w / 2, 204, 600, 26);

  // Grade medallion.
  const gx = 428; const gy = 330;
  ctx.beginPath(); ctx.arc(gx, gy, 74, 0, Math.PI * 2);
  ctx.fillStyle = grade === 'S' ? '#3a2c05' : '#12233f';
  ctx.fill();
  ctx.strokeStyle = grade === 'S' ? PALETTE.needle : PALETTE.auroraGreen;
  ctx.lineWidth = 5; ctx.stroke();
  ctx.fillStyle = grade === 'S' ? PALETTE.needle : PALETTE.auroraGreen;
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.fillText(grade, gx, gy + 34);
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('PILOT GRADE', gx, gy + 104);

  const rows = [
    ['Aurora rings', `${state.ringsPassed} / 5`],
    ['Drop accuracy', state.dropError === null ? '—' : `${state.dropError} m from flare`],
    ['Landing', state.landingGrade ? state.landingGrade.toUpperCase() : '—'],
    ['Fuel remaining', `${Math.round(p.fuel)}%`],
    ['Hull', `${Math.round(p.hull)}%`],
    ['Sortie time', formatTime(state.time)],
    ['Time bonus', `+${timeBonus}`],
    ['TOTAL SCORE', String(total)],
  ];
  ctx.textAlign = 'left';
  rows.forEach(([label, value], i) => {
    const y = 272 + i * 38;
    const last = i === rows.length - 1;
    ctx.fillStyle = last ? PALETTE.needle : PALETTE.hudDim;
    ctx.font = `${last ? '800' : '600'} 20px system-ui, sans-serif`;
    ctx.fillText(label, 548, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = last ? PALETTE.needle : PALETTE.hudText;
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.fillText(value, 930, y);
    ctx.textAlign = 'left';
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText(
    `Flight log — max altitude ${Math.round(state.log.maxAlt)} m · top speed ${Math.round(state.log.topSpeed)} m/s · ${(state.log.distance / 1000).toFixed(1)} km flown`,
    VIEW.w / 2, 588,
  );
  button(ctx, END_BUTTONS.again, '↻  FLY AGAIN', true);
}

export function drawLost(ctx, state) {
  veil(ctx, 0.52);
  card(ctx, 320, 120, 640, 500);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.bad;
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.fillText(state.outcome.kind === 'ditched' ? 'DOWN, BUT WALKING AWAY' : 'SORTIE LOST', VIEW.w / 2, 182);
  ctx.fillStyle = '#f2f8ff';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText(state.outcome.title, VIEW.w / 2, 244);
  ctx.fillStyle = PALETTE.hudText;
  ctx.font = '600 21px system-ui, sans-serif';
  wrapText(ctx, state.outcome.detail, VIEW.w / 2, 292, 560, 30);

  const rows = [
    ['Rings threaded', `${state.ringsPassed} / 5`],
    ['Supplies', state.dropError === null ? 'still aboard' : `${state.dropError} m from flare`],
    ['Score', String(state.score)],
    ['Time aloft', formatTime(state.time)],
  ];
  rows.forEach(([label, value], i) => {
    const y = 396 + i * 40;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.hudDim;
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText(label, 430, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.fillText(value, 850, y);
  });
  ctx.textAlign = 'center';
  button(ctx, END_BUTTONS.again, '↻  TRY AGAIN', true, PALETTE.flare);
}

export function drawPauseHelp(ctx, state) {
  veil(ctx, 0.55);
  card(ctx, 360, 92, 560, 536);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2f8ff';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText(state.help && !state.paused ? 'HOW TO FLY' : 'PAUSED', VIEW.w / 2, 156);
  const lines = [
    ['W / S or wheel', 'throttle up / down'],
    ['← →  or  A / D', 'bank and turn'],
    ['↑ / ↓', 'climb / descend'],
    ['Mouse', 'steer by position'],
    ['SPACE', 'release supply crate'],
    ['C', 'chase / cockpit camera'],
    ['M', 'mute engine & wind'],
    ['P or Esc', 'pause'],
    ['R', 'restart sortie'],
    ['', ''],
    ['Rotate at 34 m/s. Stall below 27 m/s:', ''],
    ['nose drops — dive to regain speed.', ''],
    ['Land aligned, sink under 2.2 m/s,', ''],
    ['for a greased arrival on the ice.', ''],
  ];
  ctx.textAlign = 'left';
  lines.forEach(([key, desc], i) => {
    const y = 204 + i * 30;
    if (desc) {
      ctx.fillStyle = PALETTE.needle;
      ctx.font = '800 20px system-ui, sans-serif';
      ctx.fillText(key, 420, y);
      ctx.fillStyle = PALETTE.hudText;
      ctx.font = '600 20px system-ui, sans-serif';
      ctx.fillText(desc, 640, y);
    } else if (key) {
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.hudDim;
      ctx.font = '600 19px system-ui, sans-serif';
      ctx.fillText(key, VIEW.w / 2, y);
      ctx.textAlign = 'left';
    }
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.hudDim;
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText('Press P, Esc or ? to return to the sky', VIEW.w / 2, 606);
}

function wrapText(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, cx, yy);
      yy += lineHeight;
      line = word;
    } else line = trial;
  }
  if (line) ctx.fillText(line, cx, yy);
  return yy;
}
