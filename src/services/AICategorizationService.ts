import { Email, EmailCategory } from '../types';
import * as natural from 'natural';

export class AICategorizationService {
  private classifier: natural.LogisticRegressionClassifier;
  private initialized = false;

  constructor() {
    this.classifier = new natural.LogisticRegressionClassifier();
    this.initializeClassifier();
  }

  private initializeClassifier(): void {
    // Training data for email categorization
    const trainingData = [
      // Interested
      { text: 'interested in your product', label: EmailCategory.INTERESTED },
      { text: 'would like to know more', label: EmailCategory.INTERESTED },
      { text: 'sounds great let me know', label: EmailCategory.INTERESTED },
      { text: 'this looks promising', label: EmailCategory.INTERESTED },
      { text: 'please send more information', label: EmailCategory.INTERESTED },
      { text: 'I am interested in this opportunity', label: EmailCategory.INTERESTED },
      { text: 'tell me more about your service', label: EmailCategory.INTERESTED },
      { text: 'this could be a good fit', label: EmailCategory.INTERESTED },
      { text: 'I would like to explore this further', label: EmailCategory.INTERESTED },
      { text: 'please share more details', label: EmailCategory.INTERESTED },

      // Meeting Booked
      { text: 'meeting scheduled for tomorrow', label: EmailCategory.MEETING_BOOKED },
      { text: 'confirmed our appointment', label: EmailCategory.MEETING_BOOKED },
      { text: 'see you at 3pm', label: EmailCategory.MEETING_BOOKED },
      { text: 'calendar invite sent', label: EmailCategory.MEETING_BOOKED },
      { text: 'booked a slot for next week', label: EmailCategory.MEETING_BOOKED },
      { text: 'meeting confirmed for Friday', label: EmailCategory.MEETING_BOOKED },
      { text: 'looking forward to our call', label: EmailCategory.MEETING_BOOKED },
      { text: 'scheduled our discussion', label: EmailCategory.MEETING_BOOKED },

      // Not Interested
      { text: 'not interested at this time', label: EmailCategory.NOT_INTERESTED },
      { text: 'no thank you', label: EmailCategory.NOT_INTERESTED },
      { text: 'not a good fit for us', label: EmailCategory.NOT_INTERESTED },
      { text: 'we are not looking for this', label: EmailCategory.NOT_INTERESTED },
      { text: 'please remove me from your list', label: EmailCategory.NOT_INTERESTED },
      { text: 'not interested in your services', label: EmailCategory.NOT_INTERESTED },
      { text: 'we have other priorities', label: EmailCategory.NOT_INTERESTED },
      { text: 'not the right time for us', label: EmailCategory.NOT_INTERESTED },

      // Spam
      { text: 'congratulations you have won', label: EmailCategory.SPAM },
      { text: 'click here to claim your prize', label: EmailCategory.SPAM },
      { text: 'urgent action required', label: EmailCategory.SPAM },
      { text: 'limited time offer', label: EmailCategory.SPAM },
      { text: 'make money fast', label: EmailCategory.SPAM },
      { text: 'free gift waiting for you', label: EmailCategory.SPAM },
      { text: 'act now before it expires', label: EmailCategory.SPAM },

      // Out of Office
      { text: 'I am currently out of office', label: EmailCategory.OUT_OF_OFFICE },
      { text: 'on vacation until next week', label: EmailCategory.OUT_OF_OFFICE },
      { text: 'will be back on Monday', label: EmailCategory.OUT_OF_OFFICE },
      { text: 'currently unavailable', label: EmailCategory.OUT_OF_OFFICE },
      { text: 'out of office auto reply', label: EmailCategory.OUT_OF_OFFICE },
      { text: 'away from office', label: EmailCategory.OUT_OF_OFFICE },
      { text: 'on leave until', label: EmailCategory.OUT_OF_OFFICE }
    ];

    // Train the classifier
    trainingData.forEach(item => {
      this.classifier.addDocument(item.text, item.label);
    });

    this.classifier.train();
    this.initialized = true;
    console.log('✅ AI Categorization model trained');
  }

  async categorizeEmail(email: Email): Promise<{ category: EmailCategory, confidence: number }> {
    if (!this.initialized) {
      return { category: EmailCategory.UNCATEGORIZED, confidence: 0 };
    }

    try {
      // Combine subject and body for classification
      const text = `${email.subject} ${email.body}`.toLowerCase();
      
      // Get classification with confidence scores
      const classifications = this.classifier.getClassifications(text);
      
      if (classifications.length === 0) {
        return { category: EmailCategory.UNCATEGORIZED, confidence: 0 };
      }

      // Get the highest confidence classification
      const topClassification = classifications.reduce((prev, current) => 
        (prev.value > current.value) ? prev : current
      );

      // Apply additional rules for better accuracy
      const enhancedCategory = this.applyBusinessRules(email, topClassification.label as EmailCategory);
      
      return {
        category: enhancedCategory,
        confidence: Math.round(topClassification.value * 100) / 100
      };
    } catch (error) {
      console.error('Error categorizing email:', error);
      return { category: EmailCategory.UNCATEGORIZED, confidence: 0 };
    }
  }

  private applyBusinessRules(email: Email, aiCategory: EmailCategory): EmailCategory {
    const subject = email.subject.toLowerCase();
    const body = email.body.toLowerCase();
    const from = email.from.toLowerCase();

    // Out of office detection
    if (subject.includes('out of office') || 
        subject.includes('auto reply') ||
        body.includes('out of office') ||
        body.includes('currently unavailable')) {
      return EmailCategory.OUT_OF_OFFICE;
    }

    // Meeting booked detection
    if (subject.includes('meeting') || 
        subject.includes('appointment') ||
        subject.includes('calendar') ||
        body.includes('meeting scheduled') ||
        body.includes('calendar invite')) {
      return EmailCategory.MEETING_BOOKED;
    }

    // Spam detection (additional patterns)
    const spamKeywords = ['winner', 'congratulations', 'claim now', 'urgent', 'limited time', 'act now'];
    if (spamKeywords.some(keyword => subject.includes(keyword) || body.includes(keyword))) {
      return EmailCategory.SPAM;
    }

    // Interest detection (additional patterns)
    const interestKeywords = ['interested', 'tell me more', 'more information', 'sounds good', 'looks promising'];
    if (interestKeywords.some(keyword => body.includes(keyword))) {
      return EmailCategory.INTERESTED;
    }

    // Not interested detection
    const notInterestedKeywords = ['not interested', 'no thank you', 'remove me', 'unsubscribe'];
    if (notInterestedKeywords.some(keyword => body.includes(keyword))) {
      return EmailCategory.NOT_INTERESTED;
    }

    // Return AI classification if no business rules match
    return aiCategory;
  }

  async retrainModel(emails: Email[]): Promise<void> {
    // This method can be used to retrain the model with new labeled data
    const labeledEmails = emails.filter(email => email.category && email.category !== EmailCategory.UNCATEGORIZED);
    
    if (labeledEmails.length === 0) {
      return;
    }

    // Create new classifier
    this.classifier = new natural.LogisticRegressionClassifier();
    
    // Add existing training data
    this.initializeClassifier();
    
    // Add new training data
    labeledEmails.forEach(email => {
      const text = `${email.subject} ${email.body}`;
      this.classifier.addDocument(text, email.category!);
    });

    // Retrain
    this.classifier.train();
    console.log(`✅ Model retrained with ${labeledEmails.length} additional examples`);
  }

  getModelStats(): any {
    return {
      initialized: this.initialized,
      // Add more stats as needed
    };
  }
}