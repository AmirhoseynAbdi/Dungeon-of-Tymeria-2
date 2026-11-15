export interface CompressedImageResult {
  dataUrl: string;
  width: number;
  height: number;
  suggestedName: string;
}

const stripExtension = (filename: string): string =>
  filename.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Custom Background';

export const readAndCompressBackgroundImage = (
  file: File,
  options: { maxWidth?: number; maxHeight?: number; quality?: number } = {}
): Promise<CompressedImageResult> => {
  const maxWidth = options.maxWidth ?? 1600;
  const maxHeight = options.maxHeight ?? 900;
  const quality = options.quality ?? 0.82;
  const suggestedName = stripExtension(file.name);

  if (!file.type.startsWith('image/')) {
    return Promise.reject(new Error('Please select an image file (PNG, JPG, WebP, or SVG).'));
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const rawDataUrl = reader.result as string;
      if (!rawDataUrl) {
        reject(new Error('Selected image file was empty.'));
        return;
      }

      // Preserve SVG vector assets or already tiny raster files directly
      if (file.type === 'image/svg+xml') {
        resolve({ dataUrl: rawDataUrl, width: maxWidth, height: maxHeight, suggestedName });
        return;
      }

      const img = new Image();
      img.onerror = () => resolve({ dataUrl: rawDataUrl, width: 0, height: 0, suggestedName });
      img.onload = () => {
        const origW = img.naturalWidth || maxWidth;
        const origH = img.naturalHeight || maxHeight;
        const scale = Math.min(1, maxWidth / origW, maxHeight / origH);
        const targetW = Math.max(1, Math.round(origW * scale));
        const targetH = Math.max(1, Math.round(origH * scale));

        try {
          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve({ dataUrl: rawDataUrl, width: origW, height: origH, suggestedName });
            return;
          }
          ctx.drawImage(img, 0, 0, targetW, targetH);

          // Encode as WebP if supported or JPEG fallback to keep localStorage fast and compact
          const webpUrl = canvas.toDataURL('image/webp', quality);
          const finalUrl = webpUrl.startsWith('data:image/webp')
            ? webpUrl
            : canvas.toDataURL('image/jpeg', quality);

          // Keep original if it was already smaller in bytes than re-encoded output
          const chosenUrl =
            scale === 1 && rawDataUrl.length < finalUrl.length ? rawDataUrl : finalUrl;

          resolve({
            dataUrl: chosenUrl,
            width: targetW,
            height: targetH,
            suggestedName,
          });
        } catch {
          resolve({ dataUrl: rawDataUrl, width: origW, height: origH, suggestedName });
        }
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
};
