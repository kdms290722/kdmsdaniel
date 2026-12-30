import type { ShareCardPayload } from '@/src/types/extras';
import { hexToRgb } from '@/src/utils/format';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function downloadSummaryCardPng(payload: ShareCardPayload): void {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const [ar, ag, ab] = hexToRgb(payload.accentHex);
  const accent = payload.accentHex || '#10b981';

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#071713');
  bg.addColorStop(1, payload.bgCanvasHex || '#030b09');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Top glow
  const glow = ctx.createRadialGradient(width / 2, 120, 40, width / 2, 120, 620);
  glow.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, 0.24)`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Outer card frame
  drawRoundedRect(ctx, 64, 72, width - 128, height - 144, 40);
  ctx.fillStyle = 'rgba(7, 22, 18, 0.88)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, 0.42)`;
  ctx.stroke();

  // Header
  ctx.fillStyle = accent;
  ctx.font = '700 28px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('MONITOR DE TASAS', 120, 168);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 54px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(payload.title, 120, 238);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 26px "JetBrains Mono", monospace';
  ctx.fillText(`${payload.dateLabel}  ·  ${payload.timeLabel}`, 120, 290);

  // Divider
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(120, 338);
  ctx.lineTo(width - 120, 338);
  ctx.stroke();

  // Main USDT/VES anchor box
  drawRoundedRect(ctx, 120, 384, width - 240, 230, 28);
  ctx.fillStyle = `rgba(${ar}, ${ag}, ${ab}, 0.11)`;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, 0.36)`;
  ctx.stroke();

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 26px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Binance P2P · USDT/VES (Venta)', 164, 450);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 76px "JetBrains Mono", monospace';
  ctx.fillText(payload.usdtConverted || payload.usdtRate, 164, 548);

  // Row helper
  const drawRow = (y: number, label: string, sub: string, value: string, highlight = false) => {
    drawRoundedRect(ctx, 120, y, width - 240, 150, 24);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#f1f5f9';
    ctx.font = '600 30px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(label, 164, y + 66);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 22px "JetBrains Mono", monospace';
    ctx.fillText(sub, 164, y + 108);

    ctx.fillStyle = highlight ? accent : '#ffffff';
    ctx.font = '700 44px "JetBrains Mono", monospace';
    const textWidth = ctx.measureText(value).width;
    ctx.fillText(value, width - 164 - textWidth, y + 88);
  };

  drawRow(
    654,
    'BCV Dólar (USD)',
    payload.amountLabel ? `Tasa: ${payload.usdRate}` : `Brecha vs P2P: ${payload.brechaUsd}`,
    payload.usdConverted || payload.usdRate
  );

  drawRow(
    830,
    'BCV Euro (EUR)',
    payload.amountLabel ? `Tasa: ${payload.eurRate}` : `Brecha vs P2P: ${payload.brechaEur}`,
    payload.eurConverted || payload.eurRate
  );

  drawRow(
    1006,
    'Bitcoin (BTC)',
    'Precio spot en vivo',
    payload.btcPrice,
    true
  );

  // Footer
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 22px "Plus Jakarta Sans", system-ui, sans-serif';
  const footerText = payload.amountLabel
    ? `Cálculo realizado para ${payload.amountLabel}`
    : `Brecha USD ${payload.brechaUsd}  ·  Brecha EUR ${payload.brechaEur}`;
  ctx.fillText(footerText, 120, 1222);

  ctx.fillStyle = accent;
  ctx.font = '600 22px "JetBrains Mono", monospace';
  const tag = 'KDMS';
  const tagW = ctx.measureText(tag).width;
  ctx.fillText(tag, width - 120 - tagW, 1222);

  const link = document.createElement('a');
  link.download = `tasas-${payload.dateLabel.replace(/\s+/g, '-').toLowerCase()}.png`;
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  link.remove();
}
