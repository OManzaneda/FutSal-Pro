/**
 * Ultra-safe, lightweight image downsampling and cropping utilities.
 * Designed specifically to prevent mobile browser memory crashes (RAM exhaustion)
 * and localStorage quota errors (QuotaExceededError).
 */

export interface CropAreaPixels {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Pre-downscales any high-resolution photo (e.g. 12-48 Megapixels from modern phone cameras)
 * to a safe working dimension (max 800px) BEFORE displaying in the cropper.
 * This drops RAM usage by 95% and eliminates browser tab reload crashes on mobile.
 */
export function downscaleImageBeforeCrop(input: File | string, maxDimension = 800): Promise<string> {
  return new Promise((resolve, reject) => {
    const processBase64 = (rawBase64: string) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Error al decodificar la imagen'));
      img.onload = () => {
        let { width, height } = img;

        // If already within safe limits, return directly
        if (width <= maxDimension && height <= maxDimension) {
          resolve(rawBase64);
          return;
        }

        // Scale proportionally to maxDimension
        if (width > height) {
          if (width > maxDimension) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          }
        } else {
          if (height > maxDimension) {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d', { willReadFrequently: false });
        if (!ctx) {
          resolve(rawBase64);
          return;
        }

        // High quality bicubic smoothing
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);

        // Convert to safe, compact JPEG
        const downscaled = canvas.toDataURL('image/jpeg', 0.85);

        // Clean up canvas
        canvas.width = 0;
        canvas.height = 0;
        resolve(downscaled);
      };
      img.src = rawBase64;
    };

    if (typeof input === 'string') {
      processBase64(input);
    } else {
      if (!input.type.startsWith('image/')) {
        reject(new Error('El archivo seleccionado no es una imagen válida'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Error al leer el archivo de imagen'));
      reader.onload = () => {
        processBase64(reader.result as string);
      };
      reader.readAsDataURL(input);
    }
  });
}

function createImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.addEventListener('load', () => resolve(image));
    image.addEventListener('error', () => {
      // Retry without CORS header if initial attempt with crossOrigin failed
      const fallbackImage = new Image();
      fallbackImage.addEventListener('load', () => resolve(fallbackImage));
      fallbackImage.addEventListener('error', (err) => reject(err));
      fallbackImage.src = url;
    });
    if (!url.startsWith('data:')) {
      image.setAttribute('crossOrigin', 'anonymous');
    }
    image.src = url;
  });
}

function calculateRotatedDimensions(width: number, height: number, rotation: number) {
  const rotRad = (rotation * Math.PI) / 180;
  return {
    width: Math.abs(Math.cos(rotRad) * width) + Math.abs(Math.sin(rotRad) * height),
    height: Math.abs(Math.sin(rotRad) * width) + Math.abs(Math.cos(rotRad) * height),
  };
}

/**
 * Extracts the user's cropped area and compresses it strictly to avatar dimensions (e.g. 280x280px).
 * Generates a tiny base64 JPEG (15-30 KB) that will never saturate localStorage or memory.
 */
export async function getCroppedImg(
  imageSrc: string,
  pixelCrop: CropAreaPixels,
  rotation = 0,
  outputSize = 280
): Promise<string> {
  const image = await createImage(imageSrc);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('No se pudo inicializar el contexto 2D del lienzo');
  }

  canvas.width = outputSize;
  canvas.height = outputSize;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const scale = outputSize / pixelCrop.width;
  const destX = -pixelCrop.x * scale;
  const destY = -pixelCrop.y * scale;

  if (rotation === 0) {
    const destWidth = image.width * scale;
    const destHeight = image.height * scale;
    ctx.drawImage(
      image,
      0,
      0,
      image.width,
      image.height,
      destX,
      destY,
      destWidth,
      destHeight
    );
  } else {
    const rotRad = (rotation * Math.PI) / 180;
    const { width: bBoxWidth, height: bBoxHeight } = calculateRotatedDimensions(
      image.width,
      image.height,
      rotation
    );

    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = bBoxWidth;
    tempCanvas.height = bBoxHeight;
    const tempCtx = tempCanvas.getContext('2d');

    if (!tempCtx) {
      throw new Error('No se pudo inicializar el lienzo de rotación');
    }

    tempCtx.translate(bBoxWidth / 2, bBoxHeight / 2);
    tempCtx.rotate(rotRad);
    tempCtx.drawImage(image, -image.width / 2, -image.height / 2);

    const destWidth = bBoxWidth * scale;
    const destHeight = bBoxHeight * scale;
    ctx.drawImage(
      tempCanvas,
      0,
      0,
      bBoxWidth,
      bBoxHeight,
      destX,
      destY,
      destWidth,
      destHeight
    );

    // Free memory
    tempCanvas.width = 0;
    tempCanvas.height = 0;
  }

  // Compress to 75% quality JPEG, keeping file size ultra-low (15-30 KB)
  const result = canvas.toDataURL('image/jpeg', 0.75);

  // Free memory
  canvas.width = 0;
  canvas.height = 0;

  return result;
}
