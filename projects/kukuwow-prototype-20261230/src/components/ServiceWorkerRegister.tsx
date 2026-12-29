'use client';

import { useEffect } from 'react';

/** 註冊 Service Worker（支援 GitHub Pages 子路徑 basePath）。 */
export default function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!('serviceWorker' in navigator)) return;
    const base = process.env.NEXT_PUBLIC_BASE_PATH || '';
    const swUrl = `${base}/sw.js`;
    const scope = `${base}/`;
    const register = () => {
      navigator.serviceWorker.register(swUrl, { scope }).catch(() => {
        /* 註冊失敗（如私密瀏覽）不影響主要功能 */
      });
    };
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
    return () => window.removeEventListener('load', register);
  }, []);
  return null;
}
