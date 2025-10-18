import axios from 'axios';
import { Email } from '../types';

export class WebhookService {
  private webhookUrl: string;
  private enabled: boolean;
  private retryAttempts: number = 3;
  private retryDelay: number = 1000; // 1 second

  constructor() {
    this.webhookUrl = process.env.WEBHOOK_URL || '';
    this.enabled = !!this.webhookUrl;

    if (this.enabled) {
      console.log('✅ Webhook service initialized');
    } else {
      console.log('⚠️ Webhook service disabled (no URL provided)');
    }
  }

  async triggerWebhook(email: Email): Promise<void> {
    if (!this.enabled) {
      console.log('Webhook trigger skipped (service disabled)');
      return;
    }

    const payload = this.createWebhookPayload(email);
    
    for (let attempt = 1; attempt <= this.retryAttempts; attempt++) {
      try {
        const response = await axios.post(this.webhookUrl, payload, {
          headers: {
            'Content-Type': 'application/json',
            'User-Agent': 'EmailOnebox/1.0'
          },
          timeout: 10000 // 10 seconds timeout
        });

        if (response.status >= 200 && response.status < 300) {
          console.log(`✅ Webhook triggered successfully for email: ${email.subject}`);
          return;
        } else {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
      } catch (error) {
        console.error(`❌ Webhook attempt ${attempt} failed:`, error.message);
        
        if (attempt < this.retryAttempts) {
          console.log(`⏳ Retrying in ${this.retryDelay}ms...`);
          await this.delay(this.retryDelay);
          this.retryDelay *= 2; // Exponential backoff
        } else {
          console.error(`❌ All webhook attempts failed for email: ${email.subject}`);
          // Could store failed webhooks for later retry
          await this.handleFailedWebhook(email, error);
        }
      }
    }
  }

  private createWebhookPayload(email: Email): any {
    return {
      event: 'email.interested',
      timestamp: new Date().toISOString(),
      data: {
        email: {
          id: email.id,
          messageId: email.messageId,
          accountId: email.accountId,
          from: email.from,
          to: email.to,
          subject: email.subject,
          body: email.body,
          date: email.date,
          category: email.category,
          confidence: email.confidence,
          folder: email.folder
        },
        metadata: {
          processedAt: new Date().toISOString(),
          source: 'email-onebox',
          version: '1.0.0'
        }
      }
    };
  }

  async triggerCustomWebhook(eventType: string, data: any): Promise<void> {
    if (!this.enabled) {
      return;
    }

    const payload = {
      event: eventType,
      timestamp: new Date().toISOString(),
      data: data,
      metadata: {
        source: 'email-onebox',
        version: '1.0.0'
      }
    };

    try {
      const response = await axios.post(this.webhookUrl, payload, {
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'EmailOnebox/1.0'
        },
        timeout: 10000
      });

      console.log(`✅ Custom webhook triggered: ${eventType}`);
    } catch (error) {
      console.error(`❌ Custom webhook failed: ${eventType}`, error.message);
    }
  }

  async triggerBulkWebhook(emails: Email[]): Promise<void> {
    if (!this.enabled || emails.length === 0) {
      return;
    }

    const payload = {
      event: 'emails.bulk_interested',
      timestamp: new Date().toISOString(),
      data: {
        emails: emails.map(email => ({
          id: email.id,
          messageId: email.messageId,
          accountId: email.accountId,
          from: email.from,
          subject: email.subject,
          category: email.category,
          confidence: email.confidence,
          date: email.date
        })),
        count: emails.length
      },
      metadata: {
        source: 'email-onebox',
        version: '1.0.0'
      }
    };

    try {
      const response = await axios.post(this.webhookUrl, payload, {
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'EmailOnebox/1.0'
        },
        timeout: 15000
      });

      console.log(`✅ Bulk webhook triggered for ${emails.length} emails`);
    } catch (error) {
      console.error(`❌ Bulk webhook failed for ${emails.length} emails:`, error.message);
    }
  }

  private async handleFailedWebhook(email: Email, error: any): Promise<void> {
    // Log failed webhook for monitoring/retry later
    console.error('Failed webhook details:', {
      emailId: email.id,
      subject: email.subject,
      error: error.message,
      timestamp: new Date().toISOString()
    });

    // Could implement:
    // 1. Store in database for later retry
    // 2. Send to dead letter queue
    // 3. Alert administrators
    // 4. Fallback notification mechanism
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async testWebhook(): Promise<boolean> {
    if (!this.enabled) {
      return false;
    }

    try {
      const testPayload = {
        event: 'webhook.test',
        timestamp: new Date().toISOString(),
        data: {
          message: 'This is a test webhook from Email Onebox'
        },
        metadata: {
          source: 'email-onebox',
          version: '1.0.0',
          test: true
        }
      };

      const response = await axios.post(this.webhookUrl, testPayload, {
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'EmailOnebox/1.0'
        },
        timeout: 10000
      });

      return response.status >= 200 && response.status < 300;
    } catch (error) {
      console.error('Webhook test failed:', error.message);
      return false;
    }
  }

  updateWebhookUrl(newUrl: string): void {
    this.webhookUrl = newUrl;
    this.enabled = !!newUrl;
    console.log(`Webhook URL updated: ${this.enabled ? 'enabled' : 'disabled'}`);
  }

  getStatus(): any {
    return {
      enabled: this.enabled,
      url: this.webhookUrl ? this.webhookUrl.substring(0, 50) + '...' : null,
      retryAttempts: this.retryAttempts,
      retryDelay: this.retryDelay
    };
  }
}