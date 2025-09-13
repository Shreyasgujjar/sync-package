const fs = require('fs-extra');
const path = require('path');
const os = require('os');

const CONFIG_DIR = path.join(os.homedir(), '.ccusage-monitor');
const CONFIG_FILE = path.join(CONFIG_DIR, 'config.json');

async function setupConfig(config) {
  await fs.ensureDir(CONFIG_DIR);
  await fs.writeJson(CONFIG_FILE, config, { spaces: 2 });
  return config;
}

async function getConfig() {
  try {
    if (await fs.pathExists(CONFIG_FILE)) {
      return await fs.readJson(CONFIG_FILE);
    }
    return null;
  } catch (error) {
    return null;
  }
}

async function updateConfig(updates) {
  const config = await getConfig() || {};
  const newConfig = { ...config, ...updates };
  await setupConfig(newConfig);
  return newConfig;
}

module.exports = {
  setupConfig,
  getConfig,
  updateConfig,
  CONFIG_DIR
};