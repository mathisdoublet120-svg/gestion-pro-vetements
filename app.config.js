const base = require('./app.json');
const variant = process.env.APP_VARIANT || process.env.EXPO_PUBLIC_APP_VARIANT || 'studio';
const variants = {
  studio: { name: 'Resale Studio', slug: 'resale-studio', androidPackage: 'fr.resalestudio.app', iosBundle: 'fr.resalestudio.app' },
  intelligence: { name: 'Resale Intelligence', slug: 'resale-intelligence', androidPackage: 'fr.resaleintelligence.app', iosBundle: 'fr.resaleintelligence.app' },
  bot: { name: 'Resale Bot Pro', slug: 'resale-bot-pro', androidPackage: 'fr.resalebotpro.app', iosBundle: 'fr.resalebotpro.app' }
};
if (!variants[variant]) throw new Error('APP_VARIANT must be studio, intelligence or bot.');
const selected = variants[variant];
const icon = base.expo.icon;
module.exports = ({ config }) => ({
  ...base.expo,
  ...config,
  name: selected.name,
  slug: selected.slug,
  ios: { ...base.expo.ios, bundleIdentifier: selected.iosBundle },
  android: {
    ...base.expo.android,
    package: selected.androidPackage,
    adaptiveIcon: { ...base.expo.android.adaptiveIcon, foregroundImage: icon }
  },
  extra: { ...base.expo.extra, appVariant: variant }
});
