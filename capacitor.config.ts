// We configure Capacitor so our built web bundle wraps cleanly inside a native Android shell.
// Source: https://capacitorjs.com/docs/config
import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.barfiq.mobile',
  appName: 'BARFiq',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
