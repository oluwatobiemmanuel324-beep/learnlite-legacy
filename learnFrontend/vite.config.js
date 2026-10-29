import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0', // Exposes the server to your local network / ngrok
    port: 5173,
    allowedHosts: true, // Bypasses the host security block for ngrok and external domains
    proxy: {
      '/api': {
        target: 'http://localhost:5000', // Forwards frontend API calls to your Express backend
        changeOrigin: true,
        secure: false,
      },
    },
  },
});