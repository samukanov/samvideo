import React, { useRef, useLayoutEffect } from 'react';
import {
  registerRoot,
  Composition,
  AbsoluteFill,
  useCurrentFrame,
  useVideoConfig,
  Audio,
  staticFile
} from 'remotion';

const W = 1280, H = 720;
const FPS = 30;
const DURATION_SEC = 32;

function lerp(a, b, t) { return a + (b - a) * Math.max(0, Math.min(1, t)); }
function easeOut(t) { t = Math.max(0, Math.min(1, t)); return 1 - Math.pow(1 - t, 3); }
function clamp01(t) { return Math.max(0, Math.min(1, t)); }

// Снежинки
const SNOWFLAKES = Array.from({ length: 85 }, (_, i) => ({
  x: (i * 149) % W,
  y: (i * 83) % H,
  r: 2 + (i % 4) * 1.2,
  speed: 35 + (i % 5) * 18,
  drift: (i % 7) - 3,
  phase: i * 0.7
}));

function drawSnow(ctx, t) {
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  for (const f of SNOWFLAKES) {
    const y = (f.y + t * f.speed) % H;
    const x = (f.x + Math.sin(t * 1.5 + f.phase) * 25 + t * f.drift * 8 + W) % W;
    ctx.beginPath();
    ctx.arc(x, y, f.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Сказочная ель в снегу
function drawPine(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  // Ствол
  ctx.fillStyle = '#5d4037';
  ctx.fillRect(-12, -30, 24, 50);
  // Ярусы ветвей
  const layers = [
    { y: -50, w: 90, h: 85, col: '#1b5e20' },
    { y: -110, w: 72, h: 75, col: '#2e7d32' },
    { y: -165, w: 52, h: 65, col: '#388e3c' }
  ];
  for (const l of layers) {
    ctx.fillStyle = l.col;
    ctx.beginPath();
    ctx.moveTo(0, l.y - l.h);
    ctx.lineTo(l.w, l.y);
    ctx.lineTo(-l.w, l.y);
    ctx.closePath();
    ctx.fill();

    // Снежная шапка
    ctx.fillStyle = '#e8f4fd';
    ctx.beginPath();
    ctx.moveTo(0, l.y - l.h);
    ctx.lineTo(l.w * 0.55, l.y - l.h * 0.35);
    ctx.lineTo(l.w * 0.25, l.y - l.h * 0.45);
    ctx.lineTo(0, l.y - l.h * 0.25);
    ctx.lineTo(-l.w * 0.25, l.y - l.h * 0.45);
    ctx.lineTo(-l.w * 0.55, l.y - l.h * 0.35);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

// Олень
function drawReindeer(ctx, x, y, scale, gallop) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Ноги
  const legSwing = Math.sin(gallop) * 16;
  ctx.strokeStyle = '#6d4c41';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-25, 0); ctx.lineTo(-35 + legSwing, 52); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(5 - legSwing, 52); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(30, 0); ctx.lineTo(20 + legSwing, 52); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(48, 0); ctx.lineTo(58 - legSwing, 52); ctx.stroke();

  // Тело
  ctx.fillStyle = '#8d6e63';
  ctx.beginPath();
  ctx.ellipse(10, -15, 48, 26, 0, 0, Math.PI * 2);
  ctx.fill();

  // Шея и голова
  ctx.fillStyle = '#8d6e63';
  ctx.beginPath();
  ctx.moveTo(40, -25);
  ctx.lineTo(68, -62);
  ctx.lineTo(84, -52);
  ctx.lineTo(55, -10);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath(); ctx.ellipse(78, -58, 18, 13, -0.2, 0, Math.PI * 2); ctx.fill();

  // Рога
  ctx.strokeStyle = '#4e342e';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(72, -68); ctx.lineTo(64, -100); ctx.lineTo(52, -110); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(64, -100); ctx.lineTo(76, -112); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(80, -68); ctx.lineTo(88, -98); ctx.lineTo(100, -108); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(88, -98); ctx.lineTo(78, -110); ctx.stroke();

  // Красный нос
  ctx.fillStyle = '#ff1744';
  ctx.beginPath(); ctx.arc(94, -56, 6, 0, Math.PI * 2); ctx.fill();

  // Упряжь с бубенцом
  ctx.strokeStyle = '#d32f2f';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(45, -20); ctx.lineTo(62, -42); ctx.stroke();
  ctx.fillStyle = '#ffd700';
  ctx.beginPath(); ctx.arc(55, -30, 5, 0, Math.PI * 2); ctx.fill();

  ctx.restore();
}

// Подарок
function drawGift(ctx, x, y, w, h, col, ribbon) {
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - h, w, h, 6); ctx.fill();
  ctx.fillStyle = ribbon;
  ctx.fillRect(x - 4, y - h, 8, h);
  ctx.fillRect(x - w / 2, y - h * 0.55, w, 7);
  // Бантик
  ctx.beginPath(); ctx.arc(x - 9, y - h - 4, 7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 9, y - h - 4, 7, 0, Math.PI * 2); ctx.fill();
}

// Дед Мороз
function drawDedMoroz(ctx, x, y, scale, wave) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Шуба
  ctx.fillStyle = '#c62828';
  ctx.beginPath();
  ctx.roundRect(-46, -100, 92, 135, 26);
  ctx.fill();
  // Меховая отделка
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-46, -10, 92, 18);
  ctx.beginPath(); ctx.roundRect(-12, -100, 24, 115, 10); ctx.fill();

  // Рука с посохом / машет
  ctx.strokeStyle = '#c62828';
  ctx.lineWidth = 22; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(38, -70);
  ctx.lineTo(78 + wave * 16, -95 - wave * 22);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(78 + wave * 16, -95 - wave * 22, 12, 0, Math.PI * 2); ctx.fill();

  // Посох
  ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(-58, -120); ctx.lineTo(-58, 30); ctx.stroke();
  ctx.fillStyle = '#ffea00';
  ctx.beginPath(); ctx.arc(-58, -128, 12, 0, Math.PI * 2); ctx.fill();

  // Голова
  ctx.fillStyle = '#ffccbc';
  ctx.beginPath(); ctx.arc(0, -125, 38, 0, Math.PI * 2); ctx.fill();

  // Борода
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, -94, 42, 0, Math.PI);
  ctx.fill();
  ctx.beginPath(); ctx.arc(0, -82, 30, 0, Math.PI * 2); ctx.fill();

  // Шапка
  ctx.fillStyle = '#c62828';
  ctx.beginPath();
  ctx.moveTo(-40, -145);
  ctx.quadraticCurveTo(0, -205, 42, -145);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.roundRect(-42, -152, 84, 16, 8); ctx.fill();

  // Глаза и улыбка
  ctx.fillStyle = '#263238';
  ctx.beginPath(); ctx.arc(-13, -132, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(13, -132, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#d84315'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, -112, 11, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();

  ctx.restore();
}

// Снегурочка
function drawSnegurochka(ctx, x, y, scale, wave) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Шубка голубая
  ctx.fillStyle = '#4fc3f7';
  ctx.beginPath();
  ctx.moveTo(-34, -85);
  ctx.lineTo(34, -85);
  ctx.lineTo(52, 45);
  ctx.lineTo(-52, 45);
  ctx.closePath();
  ctx.fill();

  // Мех
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-52, 32, 104, 16);
  ctx.beginPath(); ctx.roundRect(-10, -85, 20, 118, 8); ctx.fill();

  // Рука машет
  ctx.strokeStyle = '#4fc3f7'; ctx.lineWidth = 16; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-28, -55);
  ctx.lineTo(-65 - wave * 14, -85 - wave * 18);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(-65 - wave * 14, -85 - wave * 18, 10, 0, Math.PI * 2); ctx.fill();

  // Голова
  ctx.fillStyle = '#ffe0bd';
  ctx.beginPath(); ctx.arc(0, -112, 30, 0, Math.PI * 2); ctx.fill();

  // Коса
  ctx.strokeStyle = '#ffd54f';
  ctx.lineWidth = 12; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -82); ctx.lineTo(0, -20); ctx.stroke();

  // Кокошник
  ctx.fillStyle = '#4fc3f7';
  ctx.beginPath();
  ctx.moveTo(-30, -132);
  ctx.lineTo(0, -178);
  ctx.lineTo(30, -132);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke();

  // Глаза и улыбка
  ctx.fillStyle = '#263238';
  ctx.beginPath(); ctx.arc(-10, -114, 4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(10, -114, 4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#e91e63'; ctx.lineWidth = 2.8;
  ctx.beginPath(); ctx.arc(0, -100, 9, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();

  ctx.restore();
}

// Сани с подарками
function drawSleigh(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);

  // Полозья
  ctx.strokeStyle = '#ffb300';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-140, 25);
  ctx.lineTo(115, 25);
  ctx.quadraticCurveTo(165, 25, 160, -25);
  ctx.stroke();

  // Кузов саней
  ctx.fillStyle = '#d32f2f';
  ctx.beginPath();
  ctx.moveTo(-120, -30);
  ctx.lineTo(110, -30);
  ctx.lineTo(85, 22);
  ctx.lineTo(-110, 22);
  ctx.closePath();
  ctx.fill();

  // Золотая окантовка
  ctx.strokeStyle = '#ffd700'; ctx.lineWidth = 5; ctx.stroke();

  // Гора подарков сзади
  drawGift(ctx, -75, -32, 62, 56, '#43a047', '#ffd700');
  drawGift(ctx, -15, -32, 56, 50, '#1e88e5', '#ffeb3b');
  drawGift(ctx, -48, -82, 54, 46, '#e53935', '#ffffff');
  drawGift(ctx, 25, -68, 44, 40, '#8e24aa', '#ffd700');

  ctx.restore();
}

// Праздничная плашка с текстом
function drawSpeechBox(ctx, text, alpha, yPos = 595) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  ctx.fillStyle = 'rgba(12, 24, 58, 0.86)';
  ctx.strokeStyle = '#ffd54f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(90, yPos, 1100, 96, 28);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fff8e1';
  ctx.font = 'bold 28px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Разбиваем длинный текст на 2 строки
  const words = text.split(' ');
  let line1 = '', line2 = '';
  for (const w of words) {
    if ((line1 + ' ' + w).length <= 42 && line2 === '') {
      line1 = (line1 + ' ' + w).trim();
    } else {
      line2 = (line2 + ' ' + w).trim();
    }
  }
  if (line2) {
    ctx.fillText(line1, W / 2, yPos + 34);
    ctx.fillText(line2, W / 2, yPos + 68);
  } else {
    ctx.fillText(line1, W / 2, yPos + 50);
  }
  ctx.restore();
}

function drawFrame(ctx, t) {
  // 1. Ночное сказочное небо
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0b1035');
  sky.addColorStop(0.55, '#1a2a6c');
  sky.addColorStop(1, '#2c4a8c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Луна
  ctx.fillStyle = '#fff9c4';
  ctx.beginPath(); ctx.arc(1080, 95, 52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255, 249, 196, 0.22)';
  ctx.beginPath(); ctx.arc(1080, 95, 78, 0, Math.PI * 2); ctx.fill();

  // Дальние горы и лес
  ctx.fillStyle = '#162252';
  ctx.beginPath();
  ctx.moveTo(0, 460);
  ctx.quadraticCurveTo(260, 330, 560, 440);
  ctx.quadraticCurveTo(860, 310, 1280, 450);
  ctx.lineTo(1280, 720);
  ctx.lineTo(0, 720);
  ctx.closePath();
  ctx.fill();

  // Движение саней: едем до 13.5 сек, затем плавно останавливаемся
  const rideT = Math.min(t, 13.5);
  const parallax = rideT * 110;

  // Задние ёлки (медленный параллакс)
  for (let i = 0; i < 6; i++) {
    const tx = ((i * 280 - parallax * 0.45) % (W + 260) + (W + 260)) % (W + 260) - 130;
    drawPine(ctx, tx, 485, 0.85);
  }

  // Снежная земля / дорога
  const snowGround = ctx.createLinearGradient(0, 440, 0, H);
  snowGround.addColorStop(0, '#dceefb');
  snowGround.addColorStop(1, '#90caf9');
  ctx.fillStyle = snowGround;
  ctx.beginPath();
  ctx.moveTo(0, 485);
  ctx.quadraticCurveTo(W / 2, 450, W, 485);
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  // Ближние ёлки с гирляндами
  for (let i = 0; i < 5; i++) {
    const tx = ((i * 340 - parallax) % (W + 320) + (W + 320)) % (W + 320) - 160;
    drawPine(ctx, tx, 595, 1.25);
  }

  // Позиция упряжки: плавное торможение
  const stopEase = easeOut((t - 10.5) / 3.0);
  const teamX = lerp(-120, 240, stopEase);
  const bounce = (t < 14 ? Math.sin(t * 10) * 4 : Math.sin(t * 2.5) * 1.5);

  // Олени в упряжке
  drawReindeer(ctx, teamX + 110, 510 + bounce, 1.05, t * 11);
  drawReindeer(ctx, teamX - 60, 515 - bounce, 1.05, t * 11 + 1.6);

  // Упряжь-веревка
  ctx.strokeStyle = '#ffca28';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(teamX - 10, 495);
  ctx.lineTo(teamX + 270, 500 + bounce);
  ctx.stroke();

  // Сани
  const sleighX = teamX + 360;
  const sleighY = 510 + bounce * 0.7;
  drawSleigh(ctx, sleighX, sleighY);

  // Дед Мороз и Снегурочка в санях
  const stopWave = t > 14 ? Math.sin(t * 5) * 0.5 + 0.5 : 0;
  drawDedMoroz(ctx, sleighX - 18, sleighY - 28, 0.72, stopWave);
  drawSnegurochka(ctx, sleighX + 55, sleighY - 24, 0.75, Math.sin(t * 5 + 1) * 0.5 + 0.5);

  // Волшебные искры вокруг саней
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6 + t * 2;
    const r = 150 + Math.sin(t * 4 + i) * 20;
    const sx = sleighX + Math.cos(a) * r * 1.1;
    const sy = sleighY - 30 + Math.sin(a) * r * 0.55;
    ctx.fillStyle = 'rgba(255, 235, 120, 0.75)';
    ctx.beginPath(); ctx.arc(sx, sy, 3.5, 0, Math.PI * 2); ctx.fill();
  }

  // Снегопад
  drawSnow(ctx, t);

  // Плашки с репликами (синхронизированы с озвучкой)
  const a1 = clamp01((t - 14.2) / 0.4) * clamp01((20.3 - t) / 0.4);
  const a2 = clamp01((t - 20.4) / 0.4) * clamp01((25.3 - t) / 0.4);
  const a3 = clamp01((t - 25.4) / 0.4) * clamp01((32.0 - t) / 0.5);

  drawSpeechBox(
    ctx,
    'Дорогая Дариночка! Мы уже совсем скоро будем у тебя с подарками!',
    a1
  );
  drawSpeechBox(
    ctx,
    'Веди себя хорошо в следующем году, слушайся маму и папу!',
    a2
  );
  drawSpeechBox(
    ctx,
    'Расти умницей и красавицей, чаще улыбайся и верь в чудеса! С Новым годом!',
    a3
  );
}

export const DedMorozVideo = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const canvasRef = useRef(null);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    drawFrame(ctx, frame / fps);
  }, [frame, fps]);

  return (
    <AbsoluteFill style={{ backgroundColor: '#0b1035' }}>
      <Audio src={staticFile('audio.wav')} />
      <canvas ref={canvasRef} width={W} height={H} style={{ width: '100%', height: '100%' }} />
    </AbsoluteFill>
  );
};

const Root = () => (
  <Composition
    id="DedMorozVideo"
    component={DedMorozVideo}
    durationInFrames={DURATION_SEC * FPS}
    fps={FPS}
    width={W}
    height={H}
  />
);

registerRoot(Root);
