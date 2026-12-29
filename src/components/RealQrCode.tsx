import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface RealQrCodeProps {
  value: string;
  size?: number;
  className?: string;
  alt?: string;
}

/**
 * Generates an ISO/IEC 18004 compliant, camera-scannable QR code PNG data URL
 * with proper finder/alignment patterns, Reed-Solomon error correction (M),
 * high-contrast black-on-white modules, and quiet-zone margin.
 */
export const RealQrCode: React.FC<RealQrCodeProps> = ({
  value,
  size = 256,
  className = 'w-40 h-40',
  alt,
}) => {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [error, setError] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    setError(false);

    if (!value) {
      setDataUrl('');
      return;
    }

    QRCode.toDataURL(value, {
      width: size,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setError(true);
      });

    return () => {
      active = false;
    };
  }, [value, size]);

  if (error) {
    return (
      <div
        className={`${className} flex items-center justify-center bg-slate-100 text-slate-600 text-xs text-center p-2 rounded`}
      >
        Unable to generate QR
      </div>
    );
  }

  if (!dataUrl) {
    return <div className={`${className} bg-white rounded animate-pulse`} aria-hidden="true" />;
  }

  return (
    <img
      src={dataUrl}
      alt={alt || `Scannable QR code for ${value}`}
      width={size}
      height={size}
      className={`${className} block rounded-sm select-none`}
    />
  );
};

/**
 * Generates a high-resolution PNG QR code and triggers a browser download.
 */
export async function downloadQrPng(value: string, filename: string): Promise<boolean> {
  try {
    const dataUrl = await QRCode.toDataURL(value, {
      width: 512,
      margin: 3,
      errorCorrectionLevel: 'H',
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
    });
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename.endsWith('.png') ? filename : `${filename}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return true;
  } catch {
    return false;
  }
}
