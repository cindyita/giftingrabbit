import { Share } from '@capacitor/share';
import { Clipboard } from '@capacitor/clipboard';
import { toast } from './ui.js';

export async function copyCode(code) {
  try {
    await Clipboard.write({ string: String(code) });
    toast('Código copiado');
  } catch (e) {
    toast('No se pudo copiar', 'error');
  }
}

/** Abre el menú nativo de compartir (WhatsApp, mensajes...) con el código del intercambio. */
export async function shareCode(name, code) {
  const text = `¡Únete a mi intercambio "${name}" en Gifting Rabbit! 🎁\nCódigo: ${code}`;
  try {
    const can = await Share.canShare();
    if (can.value) {
      await Share.share({ title: 'Gifting Rabbit', text, dialogTitle: 'Compartir código' });
      return;
    }
  } catch (e) {
    if (String(e?.message || '').toLowerCase().includes('cancel')) return;
  }
  copyCode(code);
}

/** Comparte un texto (resultados de juegos) con el menú nativo; si no se puede, lo copia. */
export async function shareText(title, text) {
  try {
    const can = await Share.canShare();
    if (can.value) {
      await Share.share({ title, text, dialogTitle: title });
      return;
    }
  } catch (e) {
    if (String(e?.message || '').toLowerCase().includes('cancel')) return;
  }
  try {
    await Clipboard.write({ string: text });
    toast('Se copió el resultado');
  } catch (e) {
    toast('No se pudo compartir', 'error');
  }
}
