const { syncData, startCron, stopCron, getStatus } = require('./lib/sync');
const { setupConfig, getConfig, updateConfig } = require('./lib/config');

module.exports = {
  syncData,
  startCron,
  stopCron,
  getStatus,
  setupConfig,
  getConfig,
  updateConfig
};