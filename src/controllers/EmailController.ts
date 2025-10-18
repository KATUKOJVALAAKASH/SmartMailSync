import { Request, Response } from 'express';
import { ElasticsearchService } from '../services/ElasticsearchService';
import { VectorService } from '../services/VectorService';
import { EmailSyncService } from '../services/EmailSyncService';
import { SearchQuery, EmailCategory } from '../types';

export class EmailController {
  constructor(
    private elasticsearchService: ElasticsearchService,
    private vectorService: VectorService,
    private emailSyncService: EmailSyncService
  ) {}

  async searchEmails(req: Request, res: Response): Promise<void> {
    try {
      const query: SearchQuery = {
        query: req.query.q as string,
        accountId: req.query.accountId as string,
        folder: req.query.folder as string,
        category: req.query.category as EmailCategory,
        from: req.query.from ? new Date(req.query.from as string) : undefined,
        to: req.query.to ? new Date(req.query.to as string) : undefined,
        limit: req.query.limit ? parseInt(req.query.limit as string) : 20,
        offset: req.query.offset ? parseInt(req.query.offset as string) : 0
      };

      const result = await this.elasticsearchService.searchEmails(query);
      
      res.json({
        success: true,
        data: result.emails,
        total: result.total,
        query: query
      });
    } catch (error) {
      console.error('Search emails error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to search emails'
      });
    }
  }

  async getEmailById(req: Request, res: Response): Promise<void> {
    try {
      const { emailId } = req.params;
      const email = await this.elasticsearchService.getEmailById(emailId);
      
      if (!email) {
        res.status(404).json({
          success: false,
          error: 'Email not found'
        });
        return;
      }

      res.json({
        success: true,
        data: email
      });
    } catch (error) {
      console.error('Get email error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get email'
      });
    }
  }

  async suggestReply(req: Request, res: Response): Promise<void> {
    try {
      const { emailId } = req.params;
      const email = await this.elasticsearchService.getEmailById(emailId);
      
      if (!email) {
        res.status(404).json({
          success: false,
          error: 'Email not found'
        });
        return;
      }

      const suggestion = await this.vectorService.suggestReply(email);
      
      if (!suggestion) {
        res.status(503).json({
          success: false,
          error: 'AI reply service unavailable'
        });
        return;
      }

      res.json({
        success: true,
        data: suggestion
      });
    } catch (error) {
      console.error('Suggest reply error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to generate reply suggestion'
      });
    }
  }

  async updateEmailCategory(req: Request, res: Response): Promise<void> {
    try {
      const { emailId } = req.params;
      const { category } = req.body;

      if (!Object.values(EmailCategory).includes(category)) {
        res.status(400).json({
          success: false,
          error: 'Invalid category'
        });
        return;
      }

      await this.elasticsearchService.updateEmail(emailId, { category });
      
      res.json({
        success: true,
        message: 'Email category updated successfully'
      });
    } catch (error) {
      console.error('Update category error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to update email category'
      });
    }
  }

  async getEmailStats(req: Request, res: Response): Promise<void> {
    try {
      const stats = await this.elasticsearchService.getEmailStats();
      const syncStatus = await this.emailSyncService.getAccountStatus();
      
      res.json({
        success: true,
        data: {
          elasticsearch: stats,
          sync: syncStatus
        }
      });
    } catch (error) {
      console.error('Get stats error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get email statistics'
      });
    }
  }

  async getAccounts(req: Request, res: Response): Promise<void> {
    try {
      const status = await this.emailSyncService.getAccountStatus();
      
      res.json({
        success: true,
        data: status
      });
    } catch (error) {
      console.error('Get accounts error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get account information'
      });
    }
  }

  async getFolders(req: Request, res: Response): Promise<void> {
    try {
      const { accountId } = req.params;
      
      // Get unique folders for the account from Elasticsearch
      const result = await this.elasticsearchService.searchEmails({
        accountId,
        limit: 0 // We only want aggregations
      });

      // Extract folders from aggregation (this would need to be implemented in ElasticsearchService)
      const folders = ['INBOX', 'Sent', 'Drafts', 'Spam']; // Placeholder
      
      res.json({
        success: true,
        data: folders
      });
    } catch (error) {
      console.error('Get folders error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get folders'
      });
    }
  }

  async getRecentEmails(req: Request, res: Response): Promise<void> {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 10;
      
      const result = await this.elasticsearchService.searchEmails({
        limit,
        offset: 0
      });
      
      res.json({
        success: true,
        data: result.emails
      });
    } catch (error) {
      console.error('Get recent emails error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get recent emails'
      });
    }
  }

  async getCategorizedEmails(req: Request, res: Response): Promise<void> {
    try {
      const { category } = req.params;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : 20;
      const offset = req.query.offset ? parseInt(req.query.offset as string) : 0;

      if (!Object.values(EmailCategory).includes(category as EmailCategory)) {
        res.status(400).json({
          success: false,
          error: 'Invalid category'
        });
        return;
      }

      const result = await this.elasticsearchService.searchEmails({
        category: category as EmailCategory,
        limit,
        offset
      });
      
      res.json({
        success: true,
        data: result.emails,
        total: result.total
      });
    } catch (error) {
      console.error('Get categorized emails error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get categorized emails'
      });
    }
  }
}