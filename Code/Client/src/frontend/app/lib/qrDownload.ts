import { getStoredLocale } from './i18n';

/**
 * Tải ảnh mã QR về thiết bị của người dùng
 */
export async function downloadQrImage(imageUrl: string, filename?: string): Promise<boolean> {
  const isEn = getStoredLocale() === 'en';
  const resolvedFilename = filename ?? (isEn ? 'payment-qr.png' : 'ma-qr-thanh-toan.png');
  try {
    const response = await fetch(imageUrl, { mode: 'cors' });
    if (!response.ok) {
      throw new Error(isEn ? 'Unable to download QR image via fetch' : 'Không thể tải ảnh QR qua fetch');
    }
    const blob = await response.blob();
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download =
      resolvedFilename.endsWith('.png') || resolvedFilename.endsWith('.jpg')
        ? resolvedFilename
        : `${resolvedFilename}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    return true;
  } catch {
    try {
      const link = document.createElement('a');
      link.href = imageUrl;
      link.download = resolvedFilename;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return true;
    } catch {
      return false;
    }
  }
}
