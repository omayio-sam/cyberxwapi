import { Request, Response, NextFunction } from 'express';

interface QueuedMessage {
  userId: string;
  to: string;
  message: string;
  timestamp: number;
  resolve: (value: any) => void;
  reject: (error: any) => void;
}

interface SenderMetrics {
  lastSentTime: number;
  messageCount: number;
  windowStart: number;
  queue: QueuedMessage[];
  isProcessing: boolean;
}

class APIRateLimiter {
  private senderMetrics: Map<string, SenderMetrics> = new Map();
  private readonly MAX_MESSAGES_PER_WINDOW = 2;
  private readonly WINDOW_DURATION_MS = 2000; // 2 seconds
  private readonly DEQUEUE_INTERVAL_MS = 10000; // 10 seconds
  private readonly CLEANUP_INTERVAL_MS = 300000; // 5 minutes

  constructor() {
    // Clean up old metrics periodically
    setInterval(() => {
      this.cleanupOldMetrics();
    }, this.CLEANUP_INTERVAL_MS);
  }

  private getSenderKey(req: Request): string {
    // Identify sender by API key first, then fallback to IP
    const apiKey = req.headers['x-api-key'] || req.query.apiKey || req.body.apiKey;
    if (apiKey) {
      return `api:${apiKey}`;
    }
    return `ip:${req.ip || req.connection.remoteAddress}`;
  }

  private initializeSenderMetrics(senderKey: string): SenderMetrics {
    const metrics: SenderMetrics = {
      lastSentTime: 0,
      messageCount: 0,
      windowStart: Date.now(),
      queue: [],
      isProcessing: false
    };
    this.senderMetrics.set(senderKey, metrics);
    return metrics;
  }

  private cleanupOldMetrics(): void {
    const now = Date.now();
    const OLD_THRESHOLD = 3600000; // 1 hour

    const entriesToDelete: string[] = [];
    this.senderMetrics.forEach((metrics, senderKey) => {
      if (now - metrics.lastSentTime > OLD_THRESHOLD && metrics.queue.length === 0) {
        entriesToDelete.push(senderKey);
      }
    });
    
    entriesToDelete.forEach(key => {
      this.senderMetrics.delete(key);
    });
  }

  private async processQueue(senderKey: string, metrics: SenderMetrics): Promise<void> {
    if (metrics.isProcessing || metrics.queue.length === 0) {
      return;
    }

    metrics.isProcessing = true;

    try {
      while (metrics.queue.length > 0) {
        const now = Date.now();
        
        // Wait for dequeue interval if needed
        if (metrics.lastSentTime > 0) {
          const timeSinceLastSent = now - metrics.lastSentTime;
          if (timeSinceLastSent < this.DEQUEUE_INTERVAL_MS) {
            const waitTime = this.DEQUEUE_INTERVAL_MS - timeSinceLastSent;
            console.log(`🕒 [${senderKey}] Waiting ${waitTime}ms before dequeuing next message`);
            await new Promise(resolve => setTimeout(resolve, waitTime));
          }
        }

        const queuedMessage = metrics.queue.shift();
        if (!queuedMessage) break;

        console.log(`📤 [${senderKey}] Dequeuing message to ${queuedMessage.to}`);

        try {
          // Import WhatsApp service dynamically to avoid circular dependencies
          const { whatsappService } = await import('../services/whatsapp');
          const result = await whatsappService.sendMessage(
            queuedMessage.userId,
            queuedMessage.to,
            queuedMessage.message
          );

          metrics.lastSentTime = Date.now();
          queuedMessage.resolve({ success: true, messageId: result.messageId });
        } catch (error) {
          console.error(`❌ [${senderKey}] Failed to send queued message:`, error);
          queuedMessage.reject(error);
        }
      }
    } finally {
      metrics.isProcessing = false;
    }
  }

  async checkRateLimit(
    req: Request,
    userId: string,
    to: string,
    message: string
  ): Promise<{ success: boolean; messageId?: string; queued?: boolean }> {
    const senderKey = this.getSenderKey(req);
    let metrics = this.senderMetrics.get(senderKey);

    if (!metrics) {
      metrics = this.initializeSenderMetrics(senderKey);
    }

    const now = Date.now();

    // Reset window if needed
    if (now - metrics.windowStart >= this.WINDOW_DURATION_MS) {
      metrics.windowStart = now;
      metrics.messageCount = 0;
    }

    // Check if within rate limit
    if (metrics.messageCount < this.MAX_MESSAGES_PER_WINDOW) {
      // Send immediately
      console.log(`✅ [${senderKey}] Sending message immediately (${metrics.messageCount + 1}/${this.MAX_MESSAGES_PER_WINDOW})`);
      
      try {
        const { whatsappService } = await import('../services/whatsapp');
        const result = await whatsappService.sendMessage(userId, to, message);
        
        metrics.messageCount++;
        metrics.lastSentTime = now;
        
        return { success: true, messageId: result.messageId };
      } catch (error) {
        throw error;
      }
    } else {
      // Queue the message
      console.log(`🚦 [${senderKey}] Rate limit exceeded, queuing message (queue size: ${metrics.queue.length + 1})`);
      
      return new Promise((resolve, reject) => {
        metrics!.queue.push({
          userId,
          to,
          message,
          timestamp: now,
          resolve,
          reject
        });

        // Start processing queue if not already processing
        this.processQueue(senderKey, metrics!);
      });
    }
  }

  getQueueStatus(req: Request): { queueSize: number; estimatedWaitTime: number } {
    const senderKey = this.getSenderKey(req);
    const metrics = this.senderMetrics.get(senderKey);

    if (!metrics) {
      return { queueSize: 0, estimatedWaitTime: 0 };
    }

    const queueSize = metrics.queue.length;
    const estimatedWaitTime = queueSize * this.DEQUEUE_INTERVAL_MS;

    return { queueSize, estimatedWaitTime };
  }

  getSenderStats(req: Request): {
    senderKey: string;
    currentWindow: {
      messageCount: number;
      maxMessages: number;
      windowStart: number;
      windowDuration: number;
    };
    queue: {
      size: number;
      estimatedWaitTime: number;
    };
    lastSentTime: number;
  } {
    const senderKey = this.getSenderKey(req);
    const metrics = this.senderMetrics.get(senderKey);

    if (!metrics) {
      return {
        senderKey,
        currentWindow: {
          messageCount: 0,
          maxMessages: this.MAX_MESSAGES_PER_WINDOW,
          windowStart: Date.now(),
          windowDuration: this.WINDOW_DURATION_MS
        },
        queue: {
          size: 0,
          estimatedWaitTime: 0
        },
        lastSentTime: 0
      };
    }

    const queueStatus = this.getQueueStatus(req);

    return {
      senderKey,
      currentWindow: {
        messageCount: metrics.messageCount,
        maxMessages: this.MAX_MESSAGES_PER_WINDOW,
        windowStart: metrics.windowStart,
        windowDuration: this.WINDOW_DURATION_MS
      },
      queue: {
        size: queueStatus.queueSize,
        estimatedWaitTime: queueStatus.estimatedWaitTime
      },
      lastSentTime: metrics.lastSentTime
    };
  }
}

// Create singleton instance
export const apiRateLimiter = new APIRateLimiter();

// Middleware function for Express
export const rateLimitMiddleware = (req: Request, res: Response, next: NextFunction) => {
  // Add rate limiter instance to request for use in routes
  (req as any).rateLimiter = apiRateLimiter;
  next();
};