const base = require('./app.json');
const variant = process.env.APP_VARIANT || process.env.EXPO_PUBLIC_APP_VARIANT || 'studio';
const variants = {
  studio: { name: 'Resale Studio', slug: 'resale-studio', androidPackage: 'fr.resalestudio.app', iosBundle: 'fr.resalestudio.app', icon: './assets/icon-studio.png', foreground: './assets/foreground-studio.png' },
  intelligence: { name: 'Resale Intelligence', slug: 'resale-intelligence', androidPackage: 'fr.resaleintelligence.app', iosBundle: 'fr.resaleintelligence.app', icon: './assets/icon-intelligence.png', foreground: './assets/foreground-intelligence.png' },
  bot: { name: 'Resale Bot Pro', slug: 'resale-bot-pro', androidPackage: 'fr.resalebotpro.app', iosBundle: 'fr.resalebotpro.app', icon: './assets/icon-bot.png', foreground: './assets/foreground-bot.png' }
};
if (!variants[variant]) throw new Error('APP_VARIANT must be studio, intelligence or bot.');
const selected = variants[variant];
const plugins = (base.expo.plugins || []).map(plugin => {
  if (Array.isArray(plugin) && plugin[0] === 'expo-notifications') {
    return ['expo-notifications', { ...plugin[1], icon: selected.foreground }];
  }
  return plugin;
});
module.exports = ({ config }) => ({
  ...base.expo,
  ...config,
  name: selected.name,
  slug: selected.slug,
  icon: selected.icon,
  splash: { ...base.expo.splash, image: selected.icon, resizeMode: 'contain', backgroundColor: '#070707' },
  plugins,
  ios: { ...base.expo.ios, bundleIdentifier: selected.iosBundle },
  android: {
    ...base.expo.android,
    package: selected.androidPackage,
    adaptiveIcon: {
      ...base.expo.android.adaptiveIcon,
      foregroundImage: selected.foreground,
      backgroundColor: '#070707'
    }
  },
  extra: { ...base.expo.extra, appVariant: variant }
});
