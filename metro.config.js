const { getDefaultConfig } = require('expo/metro-config');
const { withVoltra } = require('@use-voltra/metro');

module.exports = withVoltra(getDefaultConfig(__dirname));
