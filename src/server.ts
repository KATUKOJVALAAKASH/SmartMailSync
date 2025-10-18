import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { Server } from 'socket.io';
import { createServer } from 'http';
import { EmailSyncService } from './services/EmailSyncService';
import { ElasticsearchService } from './services/ElasticsearchService';
import { AICategorizationService } from './services/AICategorizationService';
import { SlackService } from './services/SlackService';
import { WebhookService } from './services/WebhookService';
import { VectorService } from './services/VectorService';
import emailRoutes, { initializeRoutes } from './routes/emailRoutes';
import { EmailAccount } from './types';

dotenv.config();

class EmailOneboxServer {
  private app: express.Application;
  private server: any;
  private io: Server;
  private emailSyncService: EmailSyncService;
  private elasticsearchService: ElasticsearchService;
  private aiService: AICategorizationService;
  private slackService: SlackService;
  private webhookService: WebhookService;
  private vectorService: VectorService;

  constructor() {
    this.app = express();
    this.server = createServer(this.app);
    this.io = new Server(this.server, {
      cors: { origin: "*", methods: ["GET", "POST"] }
    });
    
    this.setupMiddleware();
    this.setupRoutes();
    this.initializeServices();
  }

  private setupMiddleware(): void {
    this.app.use(cors());
    this.app.use(express.json());
    this.app.use(express.urlencoded({ extended: true }));
  }

  private setupRoutes(): void {
    this.app.get('/health', (req, res) => {
      res.json({ status: 'OK', timestamp: new Date().toISOString() });
    });
  }

  private async initializeServices(): Promise<void> {
    try {
      // Initialize core services
      this.elasticsearchService = new ElasticsearchService();
      await this.elasticsearchService.initialize();

      this.aiService = new AICategorizationService();
      this.slackService = new SlackService();
      this.webhookService = new WebhookService();
      this.vectorService = new VectorService();
      await this.vectorService.initialize();

      // Initialize email sync service
      this.emailSyncService = new EmailSyncService(
        this.elasticsearchService,
        this.aiService,
        this.slackService,
        this.webhookService,
        this.io
      );

      // Initialize routes with services
      initializeRoutes(
        this.elasticsearchService,
        this.vectorService,
        this.emailSyncService
      );
      this.app.use('/api/emails', emailRoutes);

      // Setup email accounts
      const accounts = this.getEmailAccounts();
      for (const account of accounts) {
        await this.emailSyncService.addAccount(account);
      }

      console.log('✅ All services initialized successfully');
    } catch (error) {
      console.error('❌ Failed to initialize services:', error);
      process.exit(1);
    }
  }

  private getEmailAccounts(): EmailAccount[] {
    const accounts: EmailAccount[] = [];
    
    // Account 1
    if (process.env.EMAIL_ACCOUNT_1_USER) {
      accounts.push({
        id: 'account1',
        host: process.env.EMAIL_ACCOUNT_1_HOST!,
        port: parseInt(process.env.EMAIL_ACCOUNT_1_PORT!),
        user: process.env.EMAIL_ACCOUNT_1_USER!,
        password: process.env.EMAIL_ACCOUNT_1_PASSWORD!,
        tls: process.env.EMAIL_ACCOUNT_1_TLS === 'true',
        name: 'Primary Account'
      });
    }

    // Account 2
    if (process.env.EMAIL_ACCOUNT_2_USER) {
      accounts.push({
        id: 'account2',
        host: process.env.EMAIL_ACCOUNT_2_HOST!,
        port: parseInt(process.env.EMAIL_ACCOUNT_2_PORT!),
        user: process.env.EMAIL_ACCOUNT_2_USER!,
        password: process.env.EMAIL_ACCOUNT_2_PASSWORD!,
        tls: process.env.EMAIL_ACCOUNT_2_TLS === 'true',
        name: 'Secondary Account'
      });
    }

    return accounts;
  }

  public start(): void {
    const port = process.env.PORT || 3000;
    this.server.listen(port, () => {
      console.log(`🚀 Email Onebox Server running on port ${port}`);
      console.log(`📧 Syncing ${this.getEmailAccounts().length} email accounts`);
    });
  }
}

const server = new EmailOneboxServer();
server.start();