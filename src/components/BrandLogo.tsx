import React from 'react';

export const APP_BRAND_NAME = 'FrameCraft Studio';

export const BRAND_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
  <rect width="64" height="64" rx="14" fill="#0B0D12" />
  <rect x="4" y="4" width="56" height="56" rx="11" stroke="#2563EB" stroke-width="2.5" stroke-opacity="0.75" />
  <rect x="13" y="16" width="38" height="32" rx="5" stroke="#F8FAFC" stroke-width="2.5" />
  <path d="M13 24H51M13 40H51" stroke="#334155" stroke-width="2" />
  <path d="M27 26.5L39 32L27 37.5V26.5Z" fill="#3B82F6" />
</svg>`;

interface BrandLogoMarkProps {
  size?: number;
  className?: string;
}

export const BrandLogoMark: React.FC<BrandLogoMarkProps> = ({
  size = 24,
  className = '',
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="64" height="64" rx="14" fill="#0B0D12" />
      <rect
        x="4"
        y="4"
        width="56"
        height="56"
        rx="11"
        stroke="#2563EB"
        strokeWidth="2.5"
        strokeOpacity="0.75"
      />
      <rect x="13" y="16" width="38" height="32" rx="5" stroke="#F8FAFC" strokeWidth="2.5" />
      <path d="M13 24H51M13 40H51" stroke="#334155" strokeWidth="2" />
      <path d="M27 26.5L39 32L27 37.5V26.5Z" fill="#3B82F6" />
    </svg>
  );
};

export function downloadBrandLogoSvg(): void {
  const blob = new Blob([BRAND_LOGO_SVG], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'framecraft-studio-logo.svg';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function downloadBrandLogoPng(withWordmark: boolean): Promise<void> {
  const width = withWordmark ? 1200 : 1024;
  const height = withWordmark ? 360 : 1024;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#0B0D12';
  ctx.fillRect(0, 0, width, height);

  const svgBlob = new Blob([BRAND_LOGO_SVG], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);

  await new Promise<void>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      if (withWordmark) {
        const iconSize = 200;
        const iconX = 72;
        const iconY = (height - iconSize) / 2;
        ctx.drawImage(img, iconX, iconY, iconSize, iconSize);
        ctx.fillStyle = '#F8FAFC';
        ctx.font = '700 84px "Plus Jakarta Sans", sans-serif';
        ctx.textBaseline = 'middle';
        ctx.fillText(APP_BRAND_NAME, iconX + iconSize + 44, height / 2 + 2);
      } else {
        ctx.drawImage(img, 0, 0, width, height);
      }
      resolve();
    };
    img.onerror = () => reject(new Error('Failed to render logo asset.'));
    img.src = svgUrl;
  }).finally(() => {
    URL.revokeObjectURL(svgUrl);
  });

  const pngBlob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!pngBlob) return;

  const pngUrl = URL.createObjectURL(pngBlob);
  const link = document.createElement('a');
  link.href = pngUrl;
  link.download = withWordmark
    ? 'framecraft-studio-wordmark.png'
    : 'framecraft-studio-icon-1024.png';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(pngUrl);
}
