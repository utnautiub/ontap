import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    // PWA: cài như ứng dụng + dùng được khi không có mạng (toàn bộ web được lưu sẵn trên máy)
    VitePWA({
      registerType: 'prompt', // có bản mới → hiện thông báo "Cập nhật" thay vì tự tải lại giữa lúc đang làm bài
      injectRegister: false, // tự đăng ký trong src/lib/pwa.ts
      includeAssets: ['icons/icon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        id: '/',
        name: 'Ôn Tập',
        short_name: 'Ôn Tập',
        description: 'Ôn Tập — ôn trắc nghiệm, thẻ ghi nhớ và ôn tập ngắt quãng cho nhiều môn học.',
        lang: 'vi',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait-primary',
        background_color: '#ffffff',
        theme_color: '#0b64f4',
        categories: ['education'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Ôn hôm nay', short_name: 'Ôn hôm nay', url: './#/', icons: [{ src: 'icons/icon-192.png', sizes: '192x192' }] },
          { name: 'Môn học', short_name: 'Môn học', url: './#/subjects', icons: [{ src: 'icons/icon-192.png', sizes: '192x192' }] },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // App một trang dùng HashRouter: mọi điều hướng đều trả về index.html
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
      devOptions: { enabled: false },
    }),
  ],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
})
