/**
 * Reduce una foto antes de subirla (máximo 1600 px por lado, JPEG).
 * Las fotos del celular pesan 3-6 MB y muchos servidores solo aceptan 2 MB.
 * Si no se puede o no conviene, regresa el archivo original.
 */
export function compressImage(file, { maxSide = 1600, quality = 0.85 } = {}) {
  return new Promise((resolve) => {
    if (!file || !file.size || !/^image\/(jpeg|png|webp)$/i.test(file.type)) return resolve(file);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      if (scale === 1 && file.size < 1.5 * 1024 * 1024) {
        URL.revokeObjectURL(url);
        return resolve(file);
      }
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          URL.revokeObjectURL(url);
          if (!blob || blob.size >= file.size) return resolve(file);
          const name = (file.name || 'imagen').replace(/\.[^.]+$/, '') + '.jpg';
          resolve(new File([blob], name, { type: 'image/jpeg' }));
        },
        'image/jpeg',
        quality
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

/** Comprime la imagen de un campo del FormData (si hay). Quita el campo si viene vacío. */
export async function prepareImageField(fd, field) {
  const file = fd.get(field);
  if (!file || !file.size) {
    fd.delete(field);
    return fd;
  }
  const small = await compressImage(file);
  fd.set(field, small, small.name);
  return fd;
}

/** Si el servidor rechazó la imagen, regresa el motivo para mostrarlo. */
export function uploadErrorMessage(res) {
  return res && typeof res === 'object' && res.error === 'image' ? res.message : null;
}
