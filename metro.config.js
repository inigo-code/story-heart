// https://docs.expo.dev/guides/customizing-metro/
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// The reader's offline dictionary ships as an SQLite file (assets/dictionary/en.db).
config.resolver.assetExts.push('db');
module.exports = config;
