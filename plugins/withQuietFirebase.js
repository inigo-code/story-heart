// Firebase is here for one thing: news from friends the moment it happens (src/lib/push.ts). Left alone it gives every phone
// an ID with Google at the first start. Off, nothing is asked of Google until a reader turns "Notes from friends" on:
// getExpoPushTokenAsync asks for the address then. No Analytics or crash reporting is in the app; these say so twice.
const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

const OFF = ['firebase_messaging_auto_init_enabled', 'firebase_analytics_collection_enabled', 'firebase_data_collection_default_enabled', 'delivery_metrics_exported_to_big_query_enabled'];

module.exports = function withQuietFirebase(config) {
  return withAndroidManifest(config, (c) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(c.modResults);
    for (const name of OFF) AndroidConfig.Manifest.addMetaDataItemToMainApplication(app, name, 'false');
    return c;
  });
};
