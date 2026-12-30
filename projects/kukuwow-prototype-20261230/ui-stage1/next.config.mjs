/**
 * Next.js 設定：靜態輸出（output: 'export'）。
 * basePath／assetPrefix 由環境變數 NEXT_PUBLIC_BASE_PATH 決定。
 */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  images: {
    unoptimized: true,
  },
  basePath,
  assetPrefix: basePath ? `${basePath}/` : '',
  trailingSlash: true,
};

export default nextConfig;
