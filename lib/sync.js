const axios = require('axios');
const fs = require('fs-extra');
const path = require('path');
const glob = require('glob');
const cron = require('node-cron');
const os = require('os');
const readline = require('readline');
const queue = require('./queue');

let cronJob = null;

// Persistent sync state file
const SYNC_STATE_FILE = path.join(os.homedir(), '.ccusage-monitor', 'sync-state.json');

// Default paths for ccusage data - Claude Code v1.0.30+
const CCUSAGE_PATHS = [
  path.join(os.homedir(), '.config', 'claude', 'projects', '*', '*.jsonl'),  // Primary location v1.0.30+
  path.join(os.homedir(), '.claude', 'projects', '*', '*.jsonl'),           // Legacy pre-v1.0.30
  path.join(os.homedir(), '.config', 'claude', '*.jsonl'),                  // Fallback
  // path.join(os.homedir(), '.claude', '*.jsonl')                             // Fallback
];

// Load sync state
async function loadSyncState() {
  try {
    if (await fs.pathExists(SYNC_STATE_FILE)) {
      return await fs.readJson(SYNC_STATE_FILE);
    }
  } catch (error) {
    console.error('Failed to load sync state:', error.message);
  }
  return {
    lastSyncTime: null,
    syncedMessages: {}, // messageId -> true
    syncedSessions: {}  // sessionId -> lastMessageCount
  };
}

// Save sync state
async function saveSyncState(state) {
  try {
    await fs.ensureDir(path.dirname(SYNC_STATE_FILE));
    await fs.writeJson(SYNC_STATE_FILE, state, { spaces: 2 });
  } catch (error) {
    console.error('Failed to save sync state:', error.message);
  }
}

async function findUsageFiles() {
  const files = [];
  
  for (const pattern of CCUSAGE_PATHS) {
    try {
      const matches = glob.sync(pattern);
      files.push(...matches);
    } catch (error) {
      // Ignore errors for non-existent paths
    }
  }
  
  return [...new Set(files)]; // Remove duplicates
}

async function parseUsageFile(filepath) {
  return new Promise((resolve, reject) => {
    const sessions = {};
    const fileStream = fs.createReadStream(filepath);
    const rl = readline.createInterface({
      input: fileStream,
      crlfDelay: Infinity
    });

    rl.on('line', (line) => {
      if (!line.trim()) return;
      
      try {
        const data = JSON.parse(line);
        
        // Skip lines without usage data
        if (!data.message?.usage) return;
        
        const sessionId = path.basename(filepath, '.jsonl');
        
        if (!sessions[sessionId]) {
          sessions[sessionId] = {
            sessionId: sessionId,
            projectPath: filepath.includes('projects') ? 
              path.basename(path.dirname(filepath)) : 'unknown',
            messages: [],
            startTime: data.timestamp,
            endTime: data.timestamp
          };
        } else {
          sessions[sessionId].endTime = data.timestamp;
        }
        
        // Extract message data
        const messageData = {
          id: data.message.id || `${sessionId}_${Date.now()}_${Math.random()}`,
          role: data.message.role || 'assistant',
          model: data.message.model || 'unknown',
          usage: data.message.usage,
          timestamp: data.timestamp,
          content: data.message.content?.slice(0, 500)
        };
        
        sessions[sessionId].messages.push(messageData);
      } catch (parseError) {
        // Skip invalid JSON lines
      }
    });

    rl.on('close', () => {
      resolve(Object.values(sessions));
    });

    rl.on('error', (error) => {
      console.error(`Error parsing file ${filepath}:`, error.message);
      resolve([]);
    });
  });
}

async function syncData(config) {
  const syncState = await loadSyncState();
  const files = await findUsageFiles();
  
  if (!files || files.length === 0) {
    // console.log('No Claude usage files found'); // Too verbose
    return { processed: 0, errors: 0, total: 0 };
  }
  
  // console.log('Found files:', files); // Too verbose
  
  const sessionsToSync = [];
  
  for (const file of files) {
    try {
      const sessions = await parseUsageFile(file);
      // console.log(`Parsed ${sessions.length} sessions from ${file}`); // Too verbose
      
      // Filter out already synced data
      for (const session of sessions) {
        const sessionId = session.sessionId;
        const messageCount = session.messages.length;
        
        // Check if session has new messages
        const lastSyncedCount = syncState.syncedSessions[sessionId] || 0;
        
        if (messageCount > lastSyncedCount) {
          // Only sync new messages
          const newMessages = session.messages.slice(lastSyncedCount);
          
          // Filter out messages we've already synced (by ID)
          const unseenMessages = newMessages.filter(msg => 
            !syncState.syncedMessages[msg.id]
          );
          
          if (unseenMessages.length > 0) {
            sessionsToSync.push({
              ...session,
              messages: unseenMessages
            });
            
            // Mark messages as synced
            unseenMessages.forEach(msg => {
              syncState.syncedMessages[msg.id] = true;
            });
            
            // Update session message count
            syncState.syncedSessions[sessionId] = messageCount;
          }
        }
      }
      
    } catch (error) {
      console.error(`Failed to parse file ${file}:`, error.message);
    }
  }
  
  if (sessionsToSync.length === 0) {
    // console.log('No new data to sync'); // Too verbose
    // Still save the state to update lastSyncTime
    syncState.lastSyncTime = new Date().toISOString();
    await saveSyncState(syncState);
    return { processed: 0, errors: 0, total: 0, message: 'No new data' };
  }
  
  if (sessionsToSync.length > 0) {
    console.log(`Syncing ${sessionsToSync.length} sessions with new data`);
  }
  
  try {
    // Batch sessions to avoid 413 Payload Too Large errors
    const SESSION_BATCH_SIZE = 10; // Send max 10 sessions at a time
    const sessionBatches = [];
    
    for (let i = 0; i < sessionsToSync.length; i += SESSION_BATCH_SIZE) {
      sessionBatches.push(sessionsToSync.slice(i, i + SESSION_BATCH_SIZE));
    }
    
    // console.log(`Splitting ${sessionsToSync.length} sessions into ${sessionBatches.length} batches`);
    
    let totalProcessed = 0;
    let totalErrors = 0;
    
    for (let batchIndex = 0; batchIndex < sessionBatches.length; batchIndex++) {
      const batch = sessionBatches[batchIndex];
      const batchMessages = batch.messages ? batch.messages.length : batch.reduce((sum, s) => sum + s.messages.length, 0);
      
      // console.log(`Processing batch ${batchIndex + 1}/${sessionBatches.length} (${batch.length} sessions`);
      
      try {
        const response = await axios.post(
          `${config.serverUrl}/api/sync/upload`,
          { sessions: batch },
          {
            headers: {
              'X-API-Key': config.apiKey,
              'Content-Type': 'application/json'
            },
            timeout: 30000
          }
        );
        
        // console.log(`Batch ${batchIndex + 1} response:`, response.data);
        // Extract processed count from summary or use session count
        const processed = response.data.summary?.totalProcessed || response.data.processed || batch.length;
        totalProcessed += processed;
        totalErrors += response.data.errors || 0;
        
      } catch (batchError) {
        console.error(`Batch ${batchIndex + 1} failed:`, batchError.message);
        
        // Handle 413 error specifically
        if (batchError.response && batchError.response.status === 413) {
          console.error('❌ Batch still too large. Skipping this batch.');
          totalErrors += batch.length;
        } else {
          // For other errors, revert the synced messages state for this batch
          for (const session of batch) {
            session.messages.forEach(msg => {
              delete syncState.syncedMessages[msg.id];
            });
            // Revert session count
            const originalCount = (syncState.syncedSessions[session.sessionId] || 0) - session.messages.length;
            if (originalCount > 0) {
              syncState.syncedSessions[session.sessionId] = originalCount;
            } else {
              delete syncState.syncedSessions[session.sessionId];
            }
          }
          totalErrors += batch.length;
        }
      }
      
      // Add small delay between batches to avoid overwhelming the server
      if (batchIndex < sessionBatches.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
    
    if (totalProcessed > 0 || totalErrors > 0) {
      console.log(`Sync completed: ${totalProcessed} processed, ${totalErrors} errors`);
    }
    
    // Save sync state after successful sync
    syncState.lastSyncTime = new Date().toISOString();
    
    // Don't cleanup synced messages - they use MongoDB ObjectIds or UUIDs
    // Just keep the syncedSessions reasonable
    const sessionsToKeep = {};
    
    // Keep sessions from the last 30 days
    for (const [sessionId, count] of Object.entries(syncState.syncedSessions)) {
      // Session IDs are UUIDs, just keep them all for now
      // Could implement proper cleanup based on last activity if needed
      sessionsToKeep[sessionId] = count;
    }
    
    // Don't overwrite syncedMessages - keep them as is
    // syncState.syncedMessages already has the right messages marked
    syncState.syncedSessions = sessionsToKeep;
    
    await saveSyncState(syncState);
    
    return {
      processed: totalProcessed,
      errors: totalErrors,
      total: sessionsToSync.length,
      batches: sessionBatches.length
    };
  } catch (error) {
    console.error('Sync failed:', error.message);
    
    // Don't save state if sync failed - we'll retry these messages
    // Revert the synced messages state
    for (const session of sessionsToSync) {
      session.messages.forEach(msg => {
        delete syncState.syncedMessages[msg.id];
      });
      // Revert session count
      const originalCount = (syncState.syncedSessions[session.sessionId] || 0) - session.messages.length;
      if (originalCount > 0) {
        syncState.syncedSessions[session.sessionId] = originalCount;
      } else {
        delete syncState.syncedSessions[session.sessionId];
      }
    }
    
    // Queue for retry
    if (queue && queue.add) {
      await queue.add({ sessions: sessionsToSync });
    }
    
    return {
      processed: 0,
      errors: sessionsToSync.length,
      total: sessionsToSync.length,
      message: `Sync failed: ${error.message}`
    };
  }
}

async function startCron(config) {
  if (cronJob) {
    cronJob.stop();
  }
  
  const cronExpression = `*/${config.interval} * * * *`; // Every N minutes
  
  cronJob = cron.schedule(cronExpression, async () => {
    try {
      // console.log(`[${new Date().toISOString()}] Running sync...`);
      const result = await syncData(config);
      if (result.processed > 0) {
        console.log(`[${new Date().toISOString()}] Synced: ${result.processed} messages`);
      }
    } catch (error) {
      console.error(`[${new Date().toISOString()}] Sync failed:`, error.message);
    }
  });
  
  cronJob.start();
  
  // Run initial sync
  try {
    const result = await syncData(config);
    if (result.processed > 0) {
      console.log(`Initial sync: ${result.processed} messages synced`);
    }
  } catch (error) {
    console.error('Initial sync failed:', error.message);
  }
}

async function stopCron() {
  if (cronJob) {
    cronJob.stop();
    cronJob = null;
  }
}

async function getStatus(config) {
  try {
    const syncState = await loadSyncState();
    
    // Check server connectivity
    try {
      const response = await axios.get(
        `${config.serverUrl}/api/sync/status`,
        {
          headers: {
            'X-API-Key': config.apiKey
          },
          timeout: 5000
        }
      );
      
      return {
        status: 'active',
        serverReachable: true,
        lastSync: syncState.lastSyncTime,
        syncedSessions: Object.keys(syncState.syncedSessions).length,
        syncedMessages: Object.keys(syncState.syncedMessages).length,
        apiKeyStatus: response.data.apiKeyStatus || 'active',
        rateLimitRemaining: response.data.rateLimitRemaining || 'unlimited'
      };
    } catch (error) {
      return {
        status: 'offline',
        serverReachable: false,
        lastSync: syncState.lastSyncTime,
        syncedSessions: Object.keys(syncState.syncedSessions).length,
        syncedMessages: Object.keys(syncState.syncedMessages).length,
        message: 'Server is unreachable'
      };
    }
  } catch (error) {
    return {
      status: 'error',
      message: error.message
    };
  }
}

module.exports = {
  syncData,
  startCron,
  stopCron,
  getStatus
};