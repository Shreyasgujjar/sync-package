const fs = require('fs-extra');
const path = require('path');
const { CONFIG_DIR } = require('./config');

const QUEUE_FILE = path.join(CONFIG_DIR, 'sync-queue.json');
const MAX_RETRY_ATTEMPTS = 3;
const RETRY_DELAY = 5000; // 5 seconds

class SyncQueue {
  constructor() {
    this.queue = [];
    this.processing = false;
    this.retryAttempts = {};
    this.loadQueue();
  }

  async loadQueue() {
    try {
      if (await fs.pathExists(QUEUE_FILE)) {
        const data = await fs.readJson(QUEUE_FILE);
        this.queue = data.queue || [];
        this.retryAttempts = data.retryAttempts || {};
      }
    } catch (error) {
      console.error('Failed to load queue:', error.message);
      this.queue = [];
      this.retryAttempts = {};
    }
  }

  async saveQueue() {
    try {
      await fs.ensureDir(CONFIG_DIR);
      await fs.writeJson(QUEUE_FILE, {
        queue: this.queue,
        retryAttempts: this.retryAttempts,
        lastSaved: new Date().toISOString()
      }, { spaces: 2 });
    } catch (error) {
      console.error('Failed to save queue:', error.message);
    }
  }

  async add(data) {
    const item = {
      id: Date.now().toString(),
      data,
      timestamp: new Date().toISOString(),
      attempts: 0
    };
    
    this.queue.push(item);
    await this.saveQueue();
    return item.id;
  }

  async process(syncFunction) {
    if (this.processing || this.queue.length === 0) {
      return { processed: 0, failed: 0, queued: this.queue.length };
    }

    this.processing = true;
    const results = { processed: 0, failed: 0, queued: 0 };

    while (this.queue.length > 0) {
      const item = this.queue[0];
      
      try {
        await syncFunction(item.data);
        this.queue.shift(); // Remove successfully processed item
        delete this.retryAttempts[item.id];
        results.processed++;
        await this.saveQueue();
      } catch (error) {
        console.error(`Failed to sync item ${item.id}:`, error.message);
        
        // Increment retry attempts
        this.retryAttempts[item.id] = (this.retryAttempts[item.id] || 0) + 1;
        
        if (this.retryAttempts[item.id] >= MAX_RETRY_ATTEMPTS) {
          console.error(`Max retry attempts reached for item ${item.id}, removing from queue`);
          this.queue.shift();
          delete this.retryAttempts[item.id];
          results.failed++;
        } else {
          // Move item to the end of the queue for retry
          this.queue.push(this.queue.shift());
          console.log(`Item ${item.id} moved to end of queue for retry (attempt ${this.retryAttempts[item.id]}/${MAX_RETRY_ATTEMPTS})`);
          
          // Wait before retrying
          await new Promise(resolve => setTimeout(resolve, RETRY_DELAY));
        }
        
        await this.saveQueue();
      }
    }

    this.processing = false;
    results.queued = this.queue.length;
    return results;
  }

  getStatus() {
    return {
      queueLength: this.queue.length,
      processing: this.processing,
      oldestItem: this.queue[0]?.timestamp || null,
      retryItems: Object.keys(this.retryAttempts).length
    };
  }

  async clear() {
    this.queue = [];
    this.retryAttempts = {};
    await this.saveQueue();
  }
}

module.exports = new SyncQueue();