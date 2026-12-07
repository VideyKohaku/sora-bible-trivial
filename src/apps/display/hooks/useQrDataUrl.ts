import QRCode from 'qrcode';
import { useEffect, useState } from 'react';

/** PNG data URL of a QR code for text; null while it renders. */
export function useQrDataUrl(text: string, size = 240): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(text, { width: size, margin: 1 }).then(
      (dataUrl) => !cancelled && setUrl(dataUrl),
      () => !cancelled && setUrl(null),
    );
    return () => {
      cancelled = true;
    };
  }, [text, size]);
  return url;
}
