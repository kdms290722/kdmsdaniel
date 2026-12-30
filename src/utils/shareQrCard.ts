import QRCode from 'qrcode';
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

export interface QrCardStyleOptions {
  accentHex?: string;
  bgCanvasHex?: string;
}

export async function generateQrShareCardBlob(
  url: string,
  options?: QrCardStyleOptions
): Promise<Blob | null> {
  const width = 900;
  const height = 1040;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const accent = options?.accentHex || '#10b981';
  const [ar, ag, ab] = hexToRgb(accent);
  const bgBase = options?.bgCanvasHex || '#030b09';

  // Outer card background
  const isMono = bgBase === '#000000';
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, isMono ? '#000000' : '#071713');
  bg.addColorStop(1, bgBase);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle accent glow at top
  if (!isMono) {
    const glow = ctx.createRadialGradient(width / 2, 0, 30, width / 2, 0, 560);
    glow.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, 0.18)`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
  }

  // Inner bordered card frame
  const padX = 28;
  const padY = 28;
  const cardW = width - padX * 2;
  const cardH = height - padY * 2;

  ctx.save();
  drawRoundedRect(ctx, padX, padY, cardW, cardH, 36);
  ctx.fillStyle = isMono ? '#000000' : 'rgba(6, 20, 16, 0.94)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = isMono ? 'rgba(255, 255, 255, 0.28)' : `rgba(${ar}, ${ag}, ${ab}, 0.45)`;
  ctx.stroke();
  ctx.restore();

  // Header band
  const headerBottomY = 178;
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 44px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.fillText('Código QR', 76, 106);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Escanéalo con tu cámara para abrir la app', 76, 148);

  // Subtle brand tag on top-right
  ctx.fillStyle = accent;
  ctx.font = '700 26px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText('$K3$', width - 76, 118);

  // Hairline divider under header
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX + 2, headerBottomY);
  ctx.lineTo(width - padX - 2, headerBottomY);
  ctx.stroke();

  // Centered rounded white QR container
  const qrBoxSize = 620;
  const qrBoxX = (width - qrBoxSize) / 2;
  const qrBoxY = 238;

  ctx.save();
  drawRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 42);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();

  // Render crisp high-resolution QR onto offscreen canvas
  const qrSize = 548;
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, url, {
    width: qrSize,
    margin: 1,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#030b09',
      light: '#ffffff',
    },
  });

  const qrDrawX = (width - qrSize) / 2;
  const qrDrawY = qrBoxY + (qrBoxSize - qrSize) / 2;
  ctx.drawImage(qrCanvas, qrDrawX, qrDrawY, qrSize, qrSize);

  // URL footer inside the card
  ctx.fillStyle = accent;
  ctx.font = '600 30px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(url, width / 2, 932);

  return new Promise<Blob | null>((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

export type ShareQrCardResult = 'shared' | 'cancelled' | 'downloaded' | 'error';

export async function shareQrCardPng(
  url: string,
  options?: QrCardStyleOptions
): Promise<ShareQrCardResult> {
  const blob = await generateQrShareCardBlob(url, options);
  if (!blob) return 'error';

  const fileName = 'qr-monitor-tasas.png';
  if (typeof File !== 'undefined') {
    const file = new File([blob], fileName, { type: 'image/png' });
    const canShareFiles =
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] });

    if (canShareFiles) {
      if (typeof navigator.clipboard?.writeText === 'function') {
        void navigator.clipboard.writeText(url).catch(() => {});
      }
      try {
        await navigator.share({
          files: [file],
          title: '$K3$ · Código QR',
          text: `Escanea este QR para abrir la app: ${url}`,
        });
        return 'shared';
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return 'cancelled';
        }
      }
    }
  }

  // Fallback: download styled QR card PNG + copy URL
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.download = fileName;
  link.href = objectUrl;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);

  if (typeof navigator.clipboard?.writeText === 'function') {
    void navigator.clipboard.writeText(url).catch(() => {});
  }
  return 'downloaded';
}
