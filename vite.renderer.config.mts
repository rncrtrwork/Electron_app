import { defineConfig } from 'vite';

// https://vitejs.dev/config
export default defineConfig({
  server: {
    // Vite's default "localhost" can bind to IPv6 only ([::1]), which Electron
    // then fails to reach on some machines. Bind to IPv4 explicitly.
    host: '127.0.0.1',
  },
});
