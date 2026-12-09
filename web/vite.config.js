import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import AutoImport from 'unplugin-auto-import/vite';
import Components from 'unplugin-vue-components/vite';

export default defineConfig({
    plugins: [
        vue(),
        AutoImport({
            imports: [
                'vue',
                { from: 'vue-i18n', imports: ['useI18n'] },
            ],
            dts: false,
        }),
        Components({
            dirs: ['src/components'],
            extensions: ['vue'],
            dts: false,
        }),
    ],
    base: './',
    build: {
        outDir: 'dist',
        assetsDir: 'assets',
        emptyOutDir: true,
        chunkSizeWarningLimit: 600,
    },
    server: {
        proxy: {
            '/api': {
                target: 'http://192.168.88.1:6677',
                changeOrigin: true,
            },
        },
    },
});
