export async function generateTeamLogo(_prompt: string): Promise<string | null> {
  // Generación por IA desactivada
  return null;
}

export async function generatePlayerAvatar(_prompt: string): Promise<string | null> {
  // Generación por IA desactivada
  return null;
}

export function compressImage(base64: string, maxWidth = 400, quality = 0.7): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = base64;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let width = img.width;
      let height = img.height;

      if (width > maxWidth) {
        height = (maxWidth / width) * height;
        width = maxWidth;
      }

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => resolve(base64);
  });
}
