import { OpenAI } from 'openai';
import { Email, AIReplyContext, SuggestedReply } from '../types';

export class VectorService {
  private openai: OpenAI;
  private enabled: boolean;
  private context: AIReplyContext;
  private vectorStore: Map<string, number[]> = new Map();

  constructor() {
    const apiKey = process.env.OPENAI_API_KEY;
    this.enabled = !!apiKey;

    if (this.enabled) {
      this.openai = new OpenAI({ apiKey });
      console.log('✅ Vector service initialized');
    } else {
      console.log('⚠️ Vector service disabled (no OpenAI API key provided)');
    }

    this.context = {
      productName: process.env.PRODUCT_NAME || 'Our Product',
      meetingLink: process.env.MEETING_LINK || 'https://cal.com/example',
      companyName: process.env.COMPANY_NAME || 'Our Company',
      agenda: 'I am applying for a job position. If the lead is interested, share the meeting booking link.'
    };
  }

  async initialize(): Promise<void> {
    if (!this.enabled) {
      return;
    }

    try {
      // Initialize with training data
      await this.loadTrainingData();
      console.log('✅ Vector database initialized with training data');
    } catch (error) {
      console.error('❌ Failed to initialize vector service:', error);
    }
  }

  private async loadTrainingData(): Promise<void> {
    const trainingExamples = [
      {
        input: "Hi, Your resume has been shortlisted. When will be a good time for you to attend the technical interview?",
        output: `Thank you for shortlisting my profile! I'm available for a technical interview. You can book a slot here: ${this.context.meetingLink}`,
        context: "job application, interview scheduling"
      },
      {
        input: "We are interested in your application. Can we schedule a call to discuss further?",
        output: `Thank you for your interest! I'd be happy to discuss my application further. Please feel free to book a convenient time: ${this.context.meetingLink}`,
        context: "job application, call scheduling"
      },
      {
        input: "Your profile looks good. Are you available for a quick chat this week?",
        output: `Thank you! I'm definitely available for a chat this week. You can schedule a time that works for you: ${this.context.meetingLink}`,
        context: "job application, availability"
      },
      {
        input: "We would like to move forward with your application. What's your availability?",
        output: `That's great news! I'm excited to move forward. Here's my calendar link to schedule our next conversation: ${this.context.meetingLink}`,
        context: "job application, next steps"
      },
      {
        input: "Can you tell me more about your experience with React?",
        output: `I'd be happy to discuss my React experience in detail. Let's schedule a call where I can walk you through my projects: ${this.context.meetingLink}`,
        context: "technical discussion, experience"
      },
      {
        input: "We have a few more questions about your background. When can we connect?",
        output: `I'm happy to answer any questions about my background. Please book a time that's convenient for you: ${this.context.meetingLink}`,
        context: "background discussion, Q&A"
      }
    ];

    // Store embeddings for training examples
    for (const example of trainingExamples) {
      try {
        const embedding = await this.getEmbedding(example.input);
        this.vectorStore.set(example.input, embedding);
      } catch (error) {
        console.error('Error creating embedding for training data:', error);
      }
    }
  }

  async suggestReply(email: Email): Promise<SuggestedReply | null> {
    if (!this.enabled) {
      return null;
    }

    try {
      // Get embedding for the incoming email
      const emailText = `${email.subject} ${email.body}`;
      const emailEmbedding = await this.getEmbedding(emailText);

      // Find similar emails in vector store
      const similarContexts = await this.findSimilarContexts(emailEmbedding);

      // Generate reply using RAG
      const reply = await this.generateReply(email, similarContexts);

      return reply;
    } catch (error) {
      console.error('Error generating suggested reply:', error);
      return null;
    }
  }

  private async getEmbedding(text: string): Promise<number[]> {
    try {
      const response = await this.openai.embeddings.create({
        model: 'text-embedding-ada-002',
        input: text.substring(0, 8000) // Limit input length
      });

      return response.data[0].embedding;
    } catch (error) {
      console.error('Error getting embedding:', error);
      throw error;
    }
  }

  private async findSimilarContexts(queryEmbedding: number[]): Promise<string[]> {
    const similarities: { text: string, similarity: number }[] = [];

    for (const [text, embedding] of this.vectorStore.entries()) {
      const similarity = this.cosineSimilarity(queryEmbedding, embedding);
      similarities.push({ text, similarity });
    }

    // Sort by similarity and return top 3
    return similarities
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, 3)
      .map(item => item.text);
  }

  private cosineSimilarity(a: number[], b: number[]): number {
    const dotProduct = a.reduce((sum, val, i) => sum + val * b[i], 0);
    const magnitudeA = Math.sqrt(a.reduce((sum, val) => sum + val * val, 0));
    const magnitudeB = Math.sqrt(b.reduce((sum, val) => sum + val * val, 0));
    
    return dotProduct / (magnitudeA * magnitudeB);
  }

  private async generateReply(email: Email, similarContexts: string[]): Promise<SuggestedReply> {
    const prompt = `
You are an AI assistant helping to generate professional email replies for job applications.

Context:
- Product/Service: ${this.context.productName}
- Company: ${this.context.companyName}
- Meeting booking link: ${this.context.meetingLink}
- Agenda: ${this.context.agenda}

Similar email contexts:
${similarContexts.map((context, i) => `${i + 1}. ${context}`).join('\n')}

Incoming email:
From: ${email.from}
Subject: ${email.subject}
Body: ${email.body}

Generate a professional, friendly reply that:
1. Acknowledges their message appropriately
2. Shows enthusiasm and professionalism
3. Includes the meeting booking link when appropriate
4. Keeps the tone conversational but professional
5. Is concise and to the point

Reply:`;

    try {
      const response = await this.openai.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [
          {
            role: 'system',
            content: 'You are a professional email assistant. Generate concise, friendly, and professional email replies.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: 300,
        temperature: 0.7
      });

      const reply = response.choices[0]?.message?.content?.trim() || '';
      
      // Calculate confidence based on similarity to training data
      const confidence = this.calculateConfidence(email, similarContexts);

      return {
        reply,
        confidence,
        context: similarContexts
      };
    } catch (error) {
      console.error('Error generating reply with OpenAI:', error);
      
      // Fallback to template-based reply
      return this.generateFallbackReply(email);
    }
  }

  private generateFallbackReply(email: Email): SuggestedReply {
    const subject = email.subject.toLowerCase();
    const body = email.body.toLowerCase();

    let reply = '';
    let confidence = 0.6;

    if (body.includes('interview') || body.includes('call') || body.includes('meeting')) {
      reply = `Thank you for your email! I'm excited about this opportunity and would be happy to schedule a time to discuss further. You can book a convenient slot here: ${this.context.meetingLink}`;
      confidence = 0.8;
    } else if (body.includes('interested') || body.includes('shortlisted')) {
      reply = `Thank you for your interest! I'm available to discuss this opportunity further. Please feel free to schedule a time that works for you: ${this.context.meetingLink}`;
      confidence = 0.7;
    } else {
      reply = `Thank you for reaching out! I'd be happy to discuss this further. You can schedule a time to connect here: ${this.context.meetingLink}`;
      confidence = 0.5;
    }

    return {
      reply,
      confidence,
      context: ['fallback template']
    };
  }

  private calculateConfidence(email: Email, similarContexts: string[]): number {
    // Base confidence on number of similar contexts found
    let confidence = Math.min(similarContexts.length * 0.3, 0.9);
    
    // Boost confidence for certain keywords
    const emailText = `${email.subject} ${email.body}`.toLowerCase();
    const highConfidenceKeywords = ['interview', 'meeting', 'call', 'schedule', 'interested'];
    
    for (const keyword of highConfidenceKeywords) {
      if (emailText.includes(keyword)) {
        confidence += 0.1;
      }
    }

    return Math.min(Math.round(confidence * 100) / 100, 0.95);
  }

  async addTrainingExample(input: string, output: string, context: string): Promise<void> {
    if (!this.enabled) {
      return;
    }

    try {
      const embedding = await this.getEmbedding(input);
      this.vectorStore.set(input, embedding);
      console.log('✅ Added new training example to vector store');
    } catch (error) {
      console.error('Error adding training example:', error);
    }
  }

  updateContext(newContext: Partial<AIReplyContext>): void {
    this.context = { ...this.context, ...newContext };
    console.log('✅ AI context updated');
  }

  getStatus(): any {
    return {
      enabled: this.enabled,
      trainingExamples: this.vectorStore.size,
      context: this.context
    };
  }
}