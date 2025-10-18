import * as Imap from 'imap';
import { simpleParser } from 'mailparser';
import { EmailAccount, Email, EmailCategory } from '../types';
import { ElasticsearchService } from './ElasticsearchService';
import { AICategorizationService } from './AICategorizationService';
import { SlackService } from './SlackService';
import { WebhookService } from './WebhookService';
import { Server } from 'socket.io';

export class EmailSyncService {
  private connections: Map<string, Imap> = new Map();
  private syncedEmails: Set<string> = new Set();

  constructor(
    private elasticsearchService: ElasticsearchService,
    private aiService: AICategorizationService,
    private slackService: SlackService,
    private webhookService: WebhookService,
    private io: Server
  ) {}

  async addAccount(account: EmailAccount): Promise<void> {
    try {
      const imap = new Imap({
        user: account.user,
        password: account.password,
        host: account.host,
        port: account.port,
        tls: account.tls,
        tlsOptions: { rejectUnauthorized: false },
        keepalive: true
      });

      await this.connectAndSync(imap, account);
      this.connections.set(account.id, imap);
      
      console.log(`✅ Connected to ${account.name} (${account.user})`);
    } catch (error) {
      console.error(`❌ Failed to connect to ${account.name}:`, error);
    }
  }

  private async connectAndSync(imap: Imap, account: EmailAccount): Promise<void> {
    return new Promise((resolve, reject) => {
      imap.once('ready', async () => {
        try {
          await this.syncRecentEmails(imap, account);
          await this.setupIdleMode(imap, account);
          resolve();
        } catch (error) {
          reject(error);
        }
      });

      imap.once('error', (err: Error) => {
        console.error(`IMAP Error for ${account.name}:`, err);
        reject(err);
      });

      imap.once('end', () => {
        console.log(`Connection ended for ${account.name}`);
        // Reconnect after 5 seconds
        setTimeout(() => this.addAccount(account), 5000);
      });

      imap.connect();
    });
  }

  private async syncRecentEmails(imap: Imap, account: EmailAccount): Promise<void> {
    return new Promise((resolve, reject) => {
      imap.openBox('INBOX', true, (err, box) => {
        if (err) {
          reject(err);
          return;
        }

        // Fetch emails from last 30 days
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        const searchCriteria = ['SINCE', thirtyDaysAgo];
        
        imap.search(searchCriteria, (err, results) => {
          if (err) {
            reject(err);
            return;
          }

          if (results.length === 0) {
            resolve();
            return;
          }

          console.log(`📧 Found ${results.length} emails in ${account.name}`);
          this.fetchEmails(imap, results, account, resolve);
        });
      });
    });
  }

  private fetchEmails(imap: Imap, uids: number[], account: EmailAccount, callback: () => void): void {
    const fetch = imap.fetch(uids, {
      bodies: '',
      struct: true,
      envelope: true
    });

    let processed = 0;
    const total = uids.length;

    fetch.on('message', (msg, seqno) => {
      let buffer = '';
      
      msg.on('body', (stream) => {
        stream.on('data', (chunk) => {
          buffer += chunk.toString('utf8');
        });
      });

      msg.once('end', async () => {
        try {
          const parsed = await simpleParser(buffer);
          const email = this.parseEmail(parsed, account, seqno.toString());
          
          if (!this.syncedEmails.has(email.id)) {
            await this.processNewEmail(email);
            this.syncedEmails.add(email.id);
          }

          processed++;
          if (processed === total) {
            callback();
          }
        } catch (error) {
          console.error('Error parsing email:', error);
          processed++;
          if (processed === total) {
            callback();
          }
        }
      });
    });

    fetch.once('error', (err) => {
      console.error('Fetch error:', err);
      callback();
    });
  }

  private async setupIdleMode(imap: Imap, account: EmailAccount): Promise<void> {
    imap.openBox('INBOX', false, (err) => {
      if (err) {
        console.error('Error opening INBOX for IDLE:', err);
        return;
      }

      console.log(`🔄 Setting up IDLE mode for ${account.name}`);
      
      imap.on('mail', async (numNewMsgs) => {
        console.log(`📬 ${numNewMsgs} new email(s) received in ${account.name}`);
        
        // Fetch the latest emails
        imap.search(['UNSEEN'], (err, results) => {
          if (err || results.length === 0) return;
          
          this.fetchEmails(imap, results, account, () => {
            console.log(`✅ Processed new emails for ${account.name}`);
          });
        });
      });

      // Start IDLE
      if (imap.serverSupports && imap.serverSupports('IDLE')) {
        imap.idle();
      } else {
        // Fallback to polling every 30 seconds
        setInterval(() => {
          imap.search(['UNSEEN'], (err, results) => {
            if (err || results.length === 0) return;
            this.fetchEmails(imap, results, account, () => {});
          });
        }, 30000);
      }
    });
  }

  private parseEmail(parsed: any, account: EmailAccount, seqno: string): Email {
    const email: Email = {
      id: `${account.id}_${seqno}_${Date.now()}`,
      messageId: parsed.messageId || `${account.id}_${seqno}`,
      accountId: account.id,
      folder: 'INBOX',
      from: parsed.from?.text || '',
      to: parsed.to?.text ? [parsed.to.text] : [],
      cc: parsed.cc?.text ? [parsed.cc.text] : [],
      subject: parsed.subject || '',
      body: parsed.text || '',
      htmlBody: parsed.html || undefined,
      date: parsed.date || new Date(),
      flags: [],
      attachments: parsed.attachments?.map((att: any) => ({
        filename: att.filename,
        contentType: att.contentType,
        size: att.size
      })) || [],
      processed: false,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    return email;
  }

  private async processNewEmail(email: Email): Promise<void> {
    try {
      // Store in Elasticsearch
      await this.elasticsearchService.indexEmail(email);

      // AI Categorization
      const category = await this.aiService.categorizeEmail(email);
      email.category = category.category;
      email.confidence = category.confidence;

      // Update in Elasticsearch with category
      await this.elasticsearchService.updateEmail(email.id, { 
        category: email.category, 
        confidence: email.confidence 
      });

      // Send notifications for interested emails
      if (email.category === EmailCategory.INTERESTED) {
        await this.slackService.sendNotification(email);
        await this.webhookService.triggerWebhook(email);
      }

      // Emit real-time update
      this.io.emit('newEmail', email);

      email.processed = true;
      console.log(`✅ Processed email: ${email.subject} [${email.category}]`);
    } catch (error) {
      console.error('Error processing email:', error);
    }
  }

  async getAccountStatus(): Promise<any> {
    const status = Array.from(this.connections.entries()).map(([id, imap]) => ({
      accountId: id,
      connected: imap.state === 'authenticated',
      state: imap.state
    }));

    return {
      totalAccounts: this.connections.size,
      syncedEmails: this.syncedEmails.size,
      accounts: status
    };
  }
}