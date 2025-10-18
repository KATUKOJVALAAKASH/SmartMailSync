import { Router } from 'express';
import { EmailController } from '../controllers/EmailController';
import { ElasticsearchService } from '../services/ElasticsearchService';
import { VectorService } from '../services/VectorService';
import { EmailSyncService } from '../services/EmailSyncService';

// This will be injected by the main server
let emailController: EmailController;

export const initializeRoutes = (
  elasticsearchService: ElasticsearchService,
  vectorService: VectorService,
  emailSyncService: EmailSyncService
) => {
  emailController = new EmailController(
    elasticsearchService,
    vectorService,
    emailSyncService
  );
};

const router = Router();

// Search emails
router.get('/search', async (req, res) => {
  await emailController.searchEmails(req, res);
});

// Get specific email
router.get('/:emailId', async (req, res) => {
  await emailController.getEmailById(req, res);
});

// Get suggested reply for email
router.get('/:emailId/suggest-reply', async (req, res) => {
  await emailController.suggestReply(req, res);
});

// Update email category
router.patch('/:emailId/category', async (req, res) => {
  await emailController.updateEmailCategory(req, res);
});

// Get email statistics
router.get('/stats/overview', async (req, res) => {
  await emailController.getEmailStats(req, res);
});

// Get account information
router.get('/accounts/status', async (req, res) => {
  await emailController.getAccounts(req, res);
});

// Get folders for specific account
router.get('/accounts/:accountId/folders', async (req, res) => {
  await emailController.getFolders(req, res);
});

// Get recent emails
router.get('/recent/list', async (req, res) => {
  await emailController.getRecentEmails(req, res);
});

// Get emails by category
router.get('/category/:category', async (req, res) => {
  await emailController.getCategorizedEmails(req, res);
});

// Health check for email services
router.get('/health/check', async (req, res) => {
  try {
    const status = await emailController.getAccounts(req, res);
    res.json({
      success: true,
      message: 'Email services are healthy',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(503).json({
      success: false,
      error: 'Email services are unhealthy',
      timestamp: new Date().toISOString()
    });
  }
});

export default router;