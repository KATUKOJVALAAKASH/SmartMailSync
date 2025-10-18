import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
});

export interface Email {
  id: string;
  messageId: string;
  accountId: string;
  folder: string;
  from: string;
  to: string[];
  subject: string;
  body: string;
  date: string;
  category?: string;
  confidence?: number;
  processed: boolean;
}

export interface SearchQuery {
  q?: string;
  accountId?: string;
  folder?: string;
  category?: string;
  limit?: number;
  offset?: number;
}

export interface SuggestedReply {
  reply: string;
  confidence: number;
  context: string[];
}

export const emailAPI = {
  // Search emails
  searchEmails: async (query: SearchQuery) => {
    const response = await api.get('/api/emails/search', { params: query });
    return response.data;
  },

  // Get specific email
  getEmail: async (emailId: string) => {
    const response = await api.get(`/api/emails/${emailId}`);
    return response.data;
  },

  // Get suggested reply
  getSuggestedReply: async (emailId: string) => {
    const response = await api.get(`/api/emails/${emailId}/suggest-reply`);
    return response.data;
  },

  // Update email category
  updateCategory: async (emailId: string, category: string) => {
    const response = await api.patch(`/api/emails/${emailId}/category`, { category });
    return response.data;
  },

  // Get email statistics
  getStats: async () => {
    const response = await api.get('/api/emails/stats/overview');
    return response.data;
  },

  // Get accounts
  getAccounts: async () => {
    const response = await api.get('/api/emails/accounts/status');
    return response.data;
  },

  // Get recent emails
  getRecentEmails: async (limit = 10) => {
    const response = await api.get('/api/emails/recent/list', { params: { limit } });
    return response.data;
  },

  // Get emails by category
  getEmailsByCategory: async (category: string, limit = 20, offset = 0) => {
    const response = await api.get(`/api/emails/category/${category}`, {
      params: { limit, offset }
    });
    return response.data;
  },
};

export default api;