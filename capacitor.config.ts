import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.luca.forge',
  appName: 'Forge',
  webDir: 'dist/forge/browser',
  plugins: {
    SystemBars: {
      // Matches index.html; allows insets to be delivered on the first layout.
      initialViewportFitValueHint: 'cover',
    },
  },
};

export default config;
