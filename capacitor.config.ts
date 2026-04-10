import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.spellsense.app',
  appName: 'SpellSense',
  webDir: 'dist-web',
  server: {
    androidScheme: 'https',
  },
};

export default config;
