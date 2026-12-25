const { withGradleProperties } = require('expo/config-plugins');

const KEY = 'AsyncStorage_db_size_in_MB';

/**
 * Raises Android's 6 MB AsyncStorage limit so that every offered Bible
 * (~5 MB each) can be downloaded alongside the app's other data.
 */
module.exports = function withBibleStorageSize(config, { sizeInMB = 50 } = {}) {
  return withGradleProperties(config, (cfg) => {
    cfg.modResults = cfg.modResults.filter((item) => !(item.type === 'property' && item.key === KEY));
    cfg.modResults.push({ type: 'property', key: KEY, value: String(sizeInMB) });
    return cfg;
  });
};
