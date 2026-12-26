// Captures the user guide screenshots with demo data:
//   CHROMIUM_PATH=... npx playwright test -c scripts/guide-screenshots.config.js
const path = require('node:path');
const base = require('../playwright.config.js');

module.exports = {
  ...base,
  testDir: '.',
  testMatch: 'capture-guide-screenshots.js',
  workers: 1,
  retries: 0,
  webServer: { ...base.webServer, cwd: path.join(__dirname, '..') },
};
