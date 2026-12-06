// Utility immagini per il generatore PDF (solo browser: usa Image e canvas)

/** Millimetri → pixel alla risoluzione indicata (default 96 dpi). */
export const mmToPx = (mm: number, dpi = 96) =>
  Math.max(1, Math.round(mm * (dpi / 25.4)));

/**
 * Ridimensiona/comprime un'immagine (data URL o URL) su canvas prima di inserirla nel PDF.
 * Restituisce null se l'immagine non si carica entro 3 secondi.
 */
export const optimizeImageDataUrl = async (
  source: string,
  targetWidthPx: number,
  targetHeightPx: number,
  quality = 0.72,
  options?: {
    fitMode?: 'cover' | 'contain';
    outputFormat?: 'jpeg' | 'png';
    backgroundColor?: string;
    paddingPx?: number;
  }
): Promise<string | null> => {
  try {
    const fitMode = options?.fitMode || 'cover';
    const outputFormat = options?.outputFormat || 'jpeg';
    const backgroundColor = options?.backgroundColor || '#ffffff';
    const paddingPx = Math.max(0, options?.paddingPx || 0);

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = source;

    await new Promise<void>((resolve, reject) => {
      if (img.complete) {
        resolve();
      } else {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Immagine non caricabile'));
        setTimeout(() => reject(new Error('Timeout caricamento immagine')), 3000);
      }
    });

    const canvas = document.createElement('canvas');
    canvas.width = targetWidthPx;
    canvas.height = targetHeightPx;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = backgroundColor;
    ctx.fillRect(0, 0, targetWidthPx, targetHeightPx);

    const sourceRatio = img.width / img.height;
    const safeWidth = Math.max(1, targetWidthPx - (paddingPx * 2));
    const safeHeight = Math.max(1, targetHeightPx - (paddingPx * 2));
    const targetRatio = safeWidth / safeHeight;

    let drawWidth = safeWidth;
    let drawHeight = safeHeight;
    let offsetX = paddingPx;
    let offsetY = paddingPx;

    if (fitMode === 'cover') {
      if (sourceRatio > targetRatio) {
        drawHeight = safeHeight;
        drawWidth = Math.round(drawHeight * sourceRatio);
        offsetX = Math.round((targetWidthPx - drawWidth) / 2);
      } else {
        drawWidth = safeWidth;
        drawHeight = Math.round(drawWidth / sourceRatio);
        offsetY = Math.round((targetHeightPx - drawHeight) / 2);
      }
    } else {
      if (sourceRatio > targetRatio) {
        drawWidth = safeWidth;
        drawHeight = Math.round(drawWidth / sourceRatio);
        offsetY = Math.round((targetHeightPx - drawHeight) / 2);
      } else {
        drawHeight = safeHeight;
        drawWidth = Math.round(drawHeight * sourceRatio);
        offsetX = Math.round((targetWidthPx - drawWidth) / 2);
      }
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);
    if (outputFormat === 'png') {
      return canvas.toDataURL('image/png');
    }
    return canvas.toDataURL('image/jpeg', quality);
  } catch {
    return null;
  }
};
