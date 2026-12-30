import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

export const metadata: Metadata = {
  title: '酷酷窩 kukuwow｜動畫小樣原型',
  description:
    '酷酷窩動畫小樣原型：一個完整水彩動漫房間、一個角色、一隻立體發光小精靈飛到面前回應再飛回去工作。',
  manifest: `${basePath}/manifest.webmanifest`,
  icons: {
    icon: [
      { url: `${basePath}/icon.png`, sizes: '128x128', type: 'image/png' },
      { url: `${basePath}/icon-192.png`, sizes: '192x192', type: 'image/png' },
      { url: `${basePath}/icon-512.png`, sizes: '512x512', type: 'image/png' },
    ],
    apple: `${basePath}/icon-192.png`,
  },
  appleWebApp: {
    capable: true,
    title: '酷酷窩',
    statusBarStyle: 'default',
  },
};

const CSP =
  "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://openrouter.ai; worker-src 'self'; manifest-src 'self'; base-uri 'self'";

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#f2dfc0',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="zh-Hant">
      <head>
        <meta httpEquiv="Content-Security-Policy" content={CSP} />
        <link rel="preload" as="image" href={`${basePath}/assets/stage3/living.webp`} />
        <link rel="preload" as="image" href={`${basePath}/assets/stage3/char-male.webp`} />
        <link rel="preload" as="image" href={`${basePath}/assets/stage3/char-female.webp`} />
        <link rel="preload" as="image" href={`${basePath}/assets/stage3/pet-cat.webp`} />
        <link rel="preload" as="image" href={`${basePath}/assets/stage3/pet-dog.webp`} />
        <link rel="preload" as="image" href={`${basePath}/assets/sprite.webp`} />
      </head>
      <body>{children}</body>
    </html>
  );
}
