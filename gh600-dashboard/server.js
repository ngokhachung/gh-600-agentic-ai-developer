const path = require('node:path');
const express = require('express');
const { loadConfig } = require('./lib/config');

function createApp(deps = {}) {
  const configPath = deps.configPath;
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  app.use(express.static(path.join(__dirname, 'public')));
  app.use('/vendor', express.static(path.join(__dirname, 'node_modules', 'chart.js', 'dist')));

  app.get('/api/health', (req, res) => {
    const { errors } = loadConfig(configPath);
    res.json({ ok: true, configErrors: errors, cliAvailable: app.locals.cliAvailable ?? null });
  });

  return app;
}

if (require.main === module) {
  const { config } = loadConfig();
  const app = createApp();
  app.listen(config.port, '127.0.0.1', () => {
    const url = `http://127.0.0.1:${config.port}/`;
    console.log(`GH-600 dashboard running at ${url}`);
    if (process.argv.includes('--open') && process.platform === 'win32') {
      require('node:child_process').exec(`start ${url}`);
    }
  });
}

module.exports = { createApp };
