import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// O painel é servido sob "/admin/" pelo Nginx.
export default defineConfig({
  base: '/admin/',
  plugins: [react()],
  server: {
    port: 5173,
    // Em desenvolvimento, encaminha /api para o backend local.
    proxy: {
      '/api': 'http://localhost:3000',
      '/audios': 'http://localhost:3000',
    },
  },
});
