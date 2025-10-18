import { Client } from '@elastic/elasticsearch';
import { Email, SearchQuery } from '../types';

export class ElasticsearchService {
  private client: Client;
  private indexName: string;

  constructor() {
    this.client = new Client({
      node: process.env.ELASTICSEARCH_URL || 'http://localhost:9200'
    });
    this.indexName = process.env.ELASTICSEARCH_INDEX || 'emails';
  }

  async initialize(): Promise<void> {
    try {
      // Check if Elasticsearch is running
      await this.client.ping();
      console.log('✅ Connected to Elasticsearch');

      // Create index if it doesn't exist
      const indexExists = await this.client.indices.exists({
        index: this.indexName
      });

      if (!indexExists) {
        await this.createIndex();
      }
    } catch (error) {
      console.error('❌ Failed to connect to Elasticsearch:', error);
      throw error;
    }
  }

  private async createIndex(): Promise<void> {
    const mapping = {
      mappings: {
        properties: {
          id: { type: 'keyword' },
          messageId: { type: 'keyword' },
          accountId: { type: 'keyword' },
          folder: { type: 'keyword' },
          from: { 
            type: 'text',
            analyzer: 'standard',
            fields: {
              keyword: { type: 'keyword' }
            }
          },
          to: { type: 'text' },
          cc: { type: 'text' },
          subject: { 
            type: 'text',
            analyzer: 'standard',
            boost: 2.0
          },
          body: { 
            type: 'text',
            analyzer: 'standard'
          },
          htmlBody: { type: 'text' },
          date: { type: 'date' },
          flags: { type: 'keyword' },
          category: { type: 'keyword' },
          confidence: { type: 'float' },
          processed: { type: 'boolean' },
          createdAt: { type: 'date' },
          updatedAt: { type: 'date' },
          attachments: {
            type: 'nested',
            properties: {
              filename: { type: 'text' },
              contentType: { type: 'keyword' },
              size: { type: 'integer' }
            }
          }
        }
      },
      settings: {
        number_of_shards: 1,
        number_of_replicas: 0,
        analysis: {
          analyzer: {
            email_analyzer: {
              type: 'custom',
              tokenizer: 'standard',
              filter: ['lowercase', 'stop', 'snowball']
            }
          }
        }
      }
    };

    await this.client.indices.create({
      index: this.indexName,
      body: mapping
    });

    console.log(`✅ Created Elasticsearch index: ${this.indexName}`);
  }

  async indexEmail(email: Email): Promise<void> {
    try {
      await this.client.index({
        index: this.indexName,
        id: email.id,
        body: email
      });
    } catch (error) {
      console.error('Error indexing email:', error);
      throw error;
    }
  }

  async updateEmail(emailId: string, updates: Partial<Email>): Promise<void> {
    try {
      await this.client.update({
        index: this.indexName,
        id: emailId,
        body: {
          doc: {
            ...updates,
            updatedAt: new Date()
          }
        }
      });
    } catch (error) {
      console.error('Error updating email:', error);
      throw error;
    }
  }

  async searchEmails(query: SearchQuery): Promise<{ emails: Email[], total: number }> {
    try {
      const searchBody: any = {
        query: {
          bool: {
            must: [],
            filter: []
          }
        },
        sort: [{ date: { order: 'desc' } }],
        from: query.offset || 0,
        size: query.limit || 20
      };

      // Text search
      if (query.query) {
        searchBody.query.bool.must.push({
          multi_match: {
            query: query.query,
            fields: ['subject^2', 'body', 'from'],
            type: 'best_fields',
            fuzziness: 'AUTO'
          }
        });
      }

      // Account filter
      if (query.accountId) {
        searchBody.query.bool.filter.push({
          term: { accountId: query.accountId }
        });
      }

      // Folder filter
      if (query.folder) {
        searchBody.query.bool.filter.push({
          term: { folder: query.folder }
        });
      }

      // Category filter
      if (query.category) {
        searchBody.query.bool.filter.push({
          term: { category: query.category }
        });
      }

      // Date range filter
      if (query.from || query.to) {
        const dateRange: any = {};
        if (query.from) dateRange.gte = query.from;
        if (query.to) dateRange.lte = query.to;
        
        searchBody.query.bool.filter.push({
          range: { date: dateRange }
        });
      }

      // If no conditions, match all
      if (searchBody.query.bool.must.length === 0 && searchBody.query.bool.filter.length === 0) {
        searchBody.query = { match_all: {} };
      }

      const response = await this.client.search({
        index: this.indexName,
        body: searchBody
      });

      const emails = response.body.hits.hits.map((hit: any) => hit._source);
      const total = response.body.hits.total.value;

      return { emails, total };
    } catch (error) {
      console.error('Error searching emails:', error);
      throw error;
    }
  }

  async getEmailById(emailId: string): Promise<Email | null> {
    try {
      const response = await this.client.get({
        index: this.indexName,
        id: emailId
      });

      return response.body._source;
    } catch (error) {
      if (error.statusCode === 404) {
        return null;
      }
      console.error('Error getting email by ID:', error);
      throw error;
    }
  }

  async getEmailStats(): Promise<any> {
    try {
      const response = await this.client.search({
        index: this.indexName,
        body: {
          size: 0,
          aggs: {
            by_account: {
              terms: { field: 'accountId' }
            },
            by_category: {
              terms: { field: 'category' }
            },
            by_folder: {
              terms: { field: 'folder' }
            },
            emails_over_time: {
              date_histogram: {
                field: 'date',
                calendar_interval: 'day',
                min_doc_count: 0
              }
            }
          }
        }
      });

      return response.body.aggregations;
    } catch (error) {
      console.error('Error getting email stats:', error);
      throw error;
    }
  }
}