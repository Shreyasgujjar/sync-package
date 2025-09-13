/**
 * Deduplication Manager for CCUsage Sync
 * Handles tracking of synced messages to prevent duplicates
 */

const fs = require('fs-extra');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

class DeduplicationManager {
  constructor() {
    this.stateFile = path.join(os.homedir(), '.ccusage-monitor', 'dedup-state.json');
    this.state = {
      syncedMessages: new Map(), // messageHash -> { uuid, timestamp, sessionId }
      sessionMessageCounts: new Map(), // sessionId -> messageCount
      lastCleanup: Date.now()
    };
    this.isDirty = false;
    this.saveInterval = null;
  }

  async initialize() {
    await this.loadState();
    // Auto-save every 30 seconds if dirty
    this.saveInterval = setInterval(() => {
      if (this.isDirty) {
        this.saveState().catch(console.error);
      }
    }, 30000);
  }

  async loadState() {
    try {
      if (await fs.pathExists(this.stateFile)) {
        const data = await fs.readJson(this.stateFile);
        this.state.syncedMessages = new Map(data.syncedMessages || []);
        this.state.sessionMessageCounts = new Map(data.sessionMessageCounts || []);
        this.state.lastCleanup = data.lastCleanup || Date.now();
        
        // Clean up old entries on load
        await this.cleanupOldEntries();
      }
    } catch (error) {
      console.error('Failed to load deduplication state:', error);
      // Start fresh if corrupted
      this.state = {
        syncedMessages: new Map(),
        sessionMessageCounts: new Map(),
        lastCleanup: Date.now()
      };
    }
  }

  async saveState() {
    try {
      await fs.ensureDir(path.dirname(this.stateFile));
      await fs.writeJson(this.stateFile, {
        syncedMessages: Array.from(this.state.syncedMessages.entries()),
        sessionMessageCounts: Array.from(this.state.sessionMessageCounts.entries()),
        lastCleanup: this.state.lastCleanup
      }, { spaces: 2 });
      this.isDirty = false;
    } catch (error) {
      console.error('Failed to save deduplication state:', error);
    }
  }

  /**
   * Generate a unique hash for a message
   */
  generateMessageHash(message, sessionId) {
    // Use multiple fields to create a unique identifier
    const parts = [
      sessionId,
      message.role || 'assistant',
      message.timestamp || '',
      message.model || '',
      JSON.stringify(message.usage || {}),
      (message.content || '').substring(0, 100), // First 100 chars of content
      message.id || message.uuid || ''
    ];
    
    return crypto.createHash('sha256')
      .update(parts.join('|'))
      .digest('hex');
  }

  /**
   * Check if a message has already been synced
   */
  isMessageSynced(message, sessionId) {
    const hash = this.generateMessageHash(message, sessionId);
    return this.state.syncedMessages.has(hash);
  }

  /**
   * Mark a message as synced
   */
  markMessageAsSynced(message, sessionId) {
    const hash = this.generateMessageHash(message, sessionId);
    this.state.syncedMessages.set(hash, {
      uuid: message.id || message.uuid,
      timestamp: message.timestamp || new Date().toISOString(),
      sessionId: sessionId,
      syncedAt: Date.now()
    });
    this.isDirty = true;
  }

  /**
   * Get count of messages already synced for a session
   */
  getSessionMessageCount(sessionId) {
    return this.state.sessionMessageCounts.get(sessionId) || 0;
  }

  /**
   * Update the message count for a session
   */
  updateSessionMessageCount(sessionId, count) {
    this.state.sessionMessageCounts.set(sessionId, count);
    this.isDirty = true;
  }

  /**
   * Filter out already synced messages from a session
   */
  filterUnsyncedMessages(session) {
    const sessionId = session.sessionId || session.id;
    const messages = session.messages || [];
    
    const unsyncedMessages = messages.filter(msg => {
      const message = msg.message || msg;
      // Only sync assistant messages with usage data
      if (!message || message.role !== 'assistant' || !message.usage) {
        return false;
      }
      return !this.isMessageSynced(message, sessionId);
    });

    return unsyncedMessages;
  }

  /**
   * Clean up entries older than 30 days
   */
  async cleanupOldEntries() {
    const thirtyDaysAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
    let cleaned = 0;

    for (const [hash, data] of this.state.syncedMessages.entries()) {
      if (data.syncedAt && data.syncedAt < thirtyDaysAgo) {
        this.state.syncedMessages.delete(hash);
        cleaned++;
      }
    }

    if (cleaned > 0) {
      console.log(`Cleaned up ${cleaned} old deduplication entries`);
      this.state.lastCleanup = Date.now();
      this.isDirty = true;
    }
  }

  /**
   * Get statistics about the deduplication state
   */
  getStats() {
    return {
      totalSyncedMessages: this.state.syncedMessages.size,
      totalSessions: this.state.sessionMessageCounts.size,
      lastCleanup: new Date(this.state.lastCleanup).toISOString()
    };
  }

  /**
   * Clear all deduplication state
   */
  async reset() {
    this.state = {
      syncedMessages: new Map(),
      sessionMessageCounts: new Map(),
      lastCleanup: Date.now()
    };
    this.isDirty = true;
    await this.saveState();
    console.log('Deduplication state reset');
  }

  /**
   * Cleanup and save on shutdown
   */
  async shutdown() {
    if (this.saveInterval) {
      clearInterval(this.saveInterval);
    }
    if (this.isDirty) {
      await this.saveState();
    }
  }
}

module.exports = DeduplicationManager;