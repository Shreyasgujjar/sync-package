module.exports = {
  apps: [{
    name: 'ccusage-monitor',
    script: './bin/cli.js',
    args: 'start',
    instances: 1,
    autorestart: true,
    watch: false,
    max_memory_restart: '500M',
    env: {
      NODE_ENV: 'production'
    },
    error_file: '~/.ccusage-monitor/logs/error.log',
    out_file: '~/.ccusage-monitor/logs/out.log',
    log_file: '~/.ccusage-monitor/logs/combined.log',
    time: true,
    merge_logs: true,
    log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
    min_uptime: '10s',
    max_restarts: 10,
    restart_delay: 4000,
    exp_backoff_restart_delay: 100
  }]
};