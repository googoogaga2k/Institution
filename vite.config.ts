import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, './src') },
  },
  server: {
    host: '0.0.0.0',
    port: 5199,
    strictPort: true,
    // 启动时先把入口和一级页面的模块 transform 掉，首屏不用边下边编译。
    // dev 下每个模块仍是一次请求（ESM 按需加载的固定成本），warmup 只消掉「首次等待」。
    warmup: {
      clientFiles: ['./src/main.tsx', './src/router.tsx', './src/routes/*.tsx', './src/components/layout/*.tsx'],
    },
    // 机构端接口直连本地后端（application.yml 的 server.port=8090），
    // 生产同域反代 /portal 即可，无需前端持有绝对地址
    proxy: {
      '/portal': { target: 'http://127.0.0.1:8090', changeOrigin: true },
    },
  },
  build: {
    // React 单独分包，便于跨页面和版本缓存。
    // 其余交给 rolldown 按引用关系自然分包，页面级 chunk 保持小而准。
    rolldownOptions: {
      output: {
        codeSplitting: {
          minSize: 20_000,
          groups: [
            // react 全家桶单独一块：几乎每页都要，且几乎永不变，最值得长期缓存
            {
              name: 'react',
              test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/,
              priority: 40,
              maxSize: 1_000_000,
            },
          ],
        },
      },
    },
  },
})
