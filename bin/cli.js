#!/usr/bin/env node

const { program } = require('commander');
const chalk = require('chalk');
const fs = require('fs-extra');
const path = require('path');
const os = require('os');
const { syncData, startCron, stopCron, getStatus } = require('../lib/sync');
const { setupConfig, getConfig } = require('../lib/config');

program
  .name('ccusage-monitor')
  .description('Sync Claude usage data to CCUsage Monitor')
  .version('1.0.0');

program
  .command('init')
  .description('Initialize sync configuration')
  .option('--api-key <key>', 'API key for authentication')
  .option('--server <url>', 'Server URL', 'https://api.ccusage-monitor.com')
  .option('--interval <minutes>', 'Sync interval in minutes (1-60)', '1')
  .action(async (options) => {
    try {
      console.log(chalk.blue('🔧 Initializing CCUsage Sync...'));
      
      if (!options.apiKey) {
        console.error(chalk.red('❌ API key is required. Use --api-key flag'));
        process.exit(1);
      }
      
      const interval = parseInt(options.interval);
      
      if (interval < 1 || interval > 60) {
        console.error(chalk.red('❌ Interval must be between 1 and 60 minutes'));
        process.exit(1);
      }
      
      await setupConfig({
        apiKey: options.apiKey,
        serverUrl: options.server,
        interval
      });
      
      console.log(chalk.green('✅ Configuration saved successfully'));
      console.log(chalk.yellow('\nTo start syncing, run:'));
      console.log(chalk.cyan('  ccusage-monitor start'));
    } catch (error) {
      console.error(chalk.red('❌ Setup failed:'), error.message);
      process.exit(1);
    }
  });

program
  .command('start')
  .description('Start automatic sync (runs in background by default)')
  .option('-f, --foreground', 'Run in foreground (keep terminal open)')
  .action(async (options) => {
    try {
      const config = await getConfig();
      if (!config) {
        console.error(chalk.red('❌ Not configured. Run "ccusage-monitor init" first'));
        process.exit(1);
      }
      
      // Default to daemon mode unless --foreground is specified
      if (!options.foreground) {
        // Check if already running
        const pidFile = path.join(os.homedir(), '.ccusage-monitor', 'sync.pid');
        if (await fs.pathExists(pidFile)) {
          const pid = await fs.readFile(pidFile, 'utf-8');
          try {
            // Check if process is actually running
            process.kill(parseInt(pid), 0);
            console.log(chalk.yellow('⚠️  Sync service is already running'));
            console.log(chalk.cyan(`   PID: ${pid}`));
            console.log(chalk.cyan('   Use "ccusage-monitor stop" to stop it first'));
            process.exit(1);
          } catch (e) {
            // Process not running, remove stale PID file
            await fs.remove(pidFile);
          }
        }
        
        const { spawn } = require('child_process');
        const logFile = path.join(os.homedir(), '.ccusage-monitor', 'sync.log');
        
        // Ensure log directory exists
        await fs.ensureDir(path.dirname(logFile));
        
        // Add startup message to log
        const startupMsg = `\n[${new Date().toISOString()}] Starting CCUsage Sync Service...\n`;
        await fs.appendFile(logFile, startupMsg);
        
        const out = fs.openSync(logFile, 'a');
        const err = fs.openSync(logFile, 'a');
        
        const child = spawn(process.argv[0], [__filename, 'start', '--foreground'], {
          detached: true,
          stdio: ['ignore', out, err]
        });
        
        child.unref();
        
        // Save PID for later management
        await fs.writeFile(pidFile, child.pid.toString());
        
        console.log(chalk.green('✅ CCUsage sync started in background'));
        console.log(chalk.cyan(`   Syncing every ${config.interval} minute(s)`));
        console.log(chalk.cyan(`   Logs: ~/.ccusage-monitor/sync.log`));
        console.log('');
        console.log(chalk.gray('Commands:'));
        console.log(chalk.gray('  ccusage-monitor status  - Check sync status'));
        console.log(chalk.gray('  ccusage-monitor stop    - Stop background sync'));
        console.log(chalk.gray('  tail -f ~/.ccusage-monitor/sync.log  - View live logs'));
        
        process.exit(0);
      } else {
        console.log(chalk.blue('🚀 Starting sync service...'));
        await startCron(config);
        console.log(chalk.green('✅ Sync service started'));
        console.log(chalk.yellow(`⏰ Syncing every ${config.interval} minute(s)`));
        
        // Keep process alive
        process.stdin.resume();
      }
    } catch (error) {
      console.error(chalk.red('❌ Failed to start:'), error.message);
      process.exit(1);
    }
  });

program
  .command('stop')
  .description('Stop background sync')
  .action(async () => {
    try {
      // Check for PID file
      const pidFile = path.join(os.homedir(), '.ccusage-monitor', 'sync.pid');
      
      if (await fs.pathExists(pidFile)) {
        const pid = await fs.readFile(pidFile, 'utf-8');
        try {
          process.kill(parseInt(pid), 'SIGTERM');
          await fs.remove(pidFile);
          console.log(chalk.green('✅ Background sync stopped'));
        } catch (killError) {
          console.log(chalk.yellow('⚠️  Service was not running'));
          await fs.remove(pidFile);
        }
      } else {
        console.log(chalk.yellow('⚠️  No background sync is running'));
        console.log(chalk.gray('   Use "ccusage-monitor start" to start syncing'));
      }
    } catch (error) {
      console.error(chalk.red('❌ Failed to stop:'), error.message);
      process.exit(1);
    }
  });

program
  .command('sync')
  .description('Run one-time sync')
  .option('--api-key <key>', 'API key (overrides config)')
  .option('--server <url>', 'Server URL (overrides config)')
  .action(async (options) => {
    try {
      let config = await getConfig();
      
      if (options.apiKey || options.server) {
        config = {
          ...config,
          apiKey: options.apiKey || config?.apiKey,
          serverUrl: options.server || config?.serverUrl
        };
      }
      
      if (!config?.apiKey) {
        console.error(chalk.red('❌ API key required. Use --api-key or run "ccusage-monitor init"'));
        process.exit(1);
      }
      
      console.log(chalk.blue('📤 Syncing data...'));
      const result = await syncData(config);
      
      console.log(chalk.green(`✅ Sync completed`));
      console.log(chalk.cyan(`   Processed: ${result.processed}`));
      console.log(chalk.cyan(`   Errors: ${result.errors}`));
      console.log(chalk.cyan(`   Total: ${result.total}`));
    } catch (error) {
      console.error(chalk.red('❌ Sync failed:'), error.message);
      process.exit(1);
    }
  });

program
  .command('status')
  .description('Check sync status')
  .action(async () => {
    try {
      const config = await getConfig();
      if (!config) {
        console.error(chalk.red('❌ Not configured. Run "ccusage-monitor init" first'));
        process.exit(1);
      }
      
      const status = await getStatus(config);
      
      console.log(chalk.blue('📊 Sync Status'));
      console.log(chalk.cyan(`   Server: ${config.serverUrl}`));
      console.log(chalk.cyan(`   Status: ${status.status}`));
      console.log(chalk.cyan(`   Server Reachable: ${status.serverReachable ? 'Yes' : 'No'}`));
      
      if (status.serverReachable) {
        console.log(chalk.cyan(`   Last Sync: ${status.lastSync || 'Never'}`));
        console.log(chalk.cyan(`   API Key Status: ${status.apiKeyStatus}`));
        console.log(chalk.cyan(`   Rate Limit Remaining: ${status.rateLimitRemaining}`));
      }
      
      if (status.queueLength > 0) {
        console.log(chalk.yellow(`   Queued Items: ${status.queueLength}`));
        console.log(chalk.yellow(`   Retry Items: ${status.retryItems}`));
      } else {
        console.log(chalk.green(`   Queue: Empty`));
      }
    } catch (error) {
      console.error(chalk.red('❌ Failed to get status:'), error.message);
      process.exit(1);
    }
  });

program.parse(process.argv);