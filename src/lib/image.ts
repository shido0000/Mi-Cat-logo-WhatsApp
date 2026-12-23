export interface CompressedImageResult {
  dataUrl: string;
  sizeKb: number;
  width: number;
  height: number;
}

export function compressImageFile(
  file: File,
  maxDimension = 600,
  initialQuality = 0.72
): Promise<CompressedImageResult> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('El archivo seleccionado no es una imagen válida.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('No se pudo procesar la imagen.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('El navegador no permite comprimir la imagen.'));
          return;
        }

        ctx.fillStyle = '#FAF9F6';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        let quality = initialQuality;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);

        // Keep payload well under Firestore security rule maxLength (180,000 chars)
        while (dataUrl.length > 155000 && quality > 0.35) {
          quality = Math.max(0.35, quality - 0.1);
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }

        const base64Length = dataUrl.split(',')[1]?.length ?? 0;
        const sizeBytes = Math.round((base64Length * 3) / 4);
        const sizeKb = Math.max(1, Math.round(sizeBytes / 1024));

        resolve({ dataUrl, sizeKb, width, height });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
