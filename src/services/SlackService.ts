import { WebClient } from '@slack/web-api';
import { Email } from '../types';

export class SlackService {
  private client: WebClient;
  private channel: string;
  private enabled: boolean;

  constructor() {
    const token = process.env.SLACK_BOT_TOKEN;
    this.channel = process.env.SLACK_CHANNEL || '#email-notifications';
    this.enabled = !!token;

    if (this.enabled) {
      this.client = new WebClient(token);
      console.log('✅ Slack service initialized');
    } else {
      console.log('⚠️ Slack service disabled (no token provided)');
    }
  }

  async sendNotification(email: Email): Promise<void> {
    if (!this.enabled) {
      console.log('Slack notification skipped (service disabled)');
      return;
    }

    try {
      const message = this.formatEmailNotification(email);
      
      await this.client.chat.postMessage({
        channel: this.channel,
        text: 'New Interested Email Received! 📧',
        blocks: [
          {
            type: 'header',
            text: {
              type: 'plain_text',
              text: '📧 New Interested Email'
            }
          },
          {
            type: 'section',
            fields: [
              {
                type: 'mrkdwn',
                text: `*From:*\n${email.from}`
              },
              {
                type: 'mrkdwn',
                text: `*Account:*\n${email.accountId}`
              },
              {
                type: 'mrkdwn',
                text: `*Subject:*\n${email.subject}`
              },
              {
                type: 'mrkdwn',
                text: `*Confidence:*\n${Math.round((email.confidence || 0) * 100)}%`
              }
            ]
          },
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: `*Preview:*\n${this.truncateText(email.body, 200)}`
            }
          },
          {
            type: 'context',
            elements: [
              {
                type: 'mrkdwn',
                text: `Received: ${email.date.toLocaleString()}`
              }
            ]
          },
          {
            type: 'actions',
            elements: [
              {
                type: 'button',
                text: {
                  type: 'plain_text',
                  text: 'View Email'
                },
                style: 'primary',
                url: `${process.env.FRONTEND_URL || 'http://localhost:3001'}/emails/${email.id}`
              },
              {
                type: 'button',
                text: {
                  type: 'plain_text',
                  text: 'Reply'
                },
                url: `${process.env.FRONTEND_URL || 'http://localhost:3001'}/emails/${email.id}/reply`
              }
            ]
          }
        ]
      });

      console.log(`✅ Slack notification sent for email: ${email.subject}`);
    } catch (error) {
      console.error('❌ Failed to send Slack notification:', error);
    }
  }

  async sendCustomMessage(message: string, channel?: string): Promise<void> {
    if (!this.enabled) {
      return;
    }

    try {
      await this.client.chat.postMessage({
        channel: channel || this.channel,
        text: message
      });
    } catch (error) {
      console.error('Failed to send custom Slack message:', error);
    }
  }

  async sendEmailSummary(stats: any): Promise<void> {
    if (!this.enabled) {
      return;
    }

    try {
      const message = {
        channel: this.channel,
        text: 'Daily Email Summary 📊',
        blocks: [
          {
            type: 'header',
            text: {
              type: 'plain_text',
              text: '📊 Daily Email Summary'
            }
          },
          {
            type: 'section',
            fields: [
              {
                type: 'mrkdwn',
                text: `*Total Emails:*\n${stats.total || 0}`
              },
              {
                type: 'mrkdwn',
                text: `*Interested:*\n${stats.interested || 0}`
              },
              {
                type: 'mrkdwn',
                text: `*Meetings Booked:*\n${stats.meetingBooked || 0}`
              },
              {
                type: 'mrkdwn',
                text: `*Not Interested:*\n${stats.notInterested || 0}`
              }
            ]
          }
        ]
      };

      await this.client.chat.postMessage(message);
    } catch (error) {
      console.error('Failed to send email summary:', error);
    }
  }

  private formatEmailNotification(email: Email): string {
    return `
🔔 *New Interested Email*

*From:* ${email.from}
*Subject:* ${email.subject}
*Account:* ${email.accountId}
*Confidence:* ${Math.round((email.confidence || 0) * 100)}%

*Preview:*
${this.truncateText(email.body, 200)}

*Received:* ${email.date.toLocaleString()}
    `.trim();
  }

  private truncateText(text: string, maxLength: number): string {
    if (text.length <= maxLength) {
      return text;
    }
    return text.substring(0, maxLength) + '...';
  }

  async testConnection(): Promise<boolean> {
    if (!this.enabled) {
      return false;
    }

    try {
      const result = await this.client.auth.test();
      return result.ok === true;
    } catch (error) {
      console.error('Slack connection test failed:', error);
      return false;
    }
  }

  getStatus(): any {
    return {
      enabled: this.enabled,
      channel: this.channel,
      connected: this.enabled // Could add actual connection test here
    };
  }
}