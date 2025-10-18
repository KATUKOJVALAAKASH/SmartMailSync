import React, { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { Email, SuggestedReply, emailAPI } from '../lib/api';
import toast from 'react-hot-toast';

interface EmailDetailProps {
  email: Email;
  onCategoryUpdate: (emailId: string, category: string) => void;
}

const EmailDetail: React.FC<EmailDetailProps> = ({ email, onCategoryUpdate }) => {
  const [suggestedReply, setSuggestedReply] = useState<SuggestedReply | null>(null);
  const [loadingReply, setLoadingReply] = useState(false);
  const [showReply, setShowReply] = useState(false);

  const categories = [
    'interested',
    'meeting_booked',
    'not_interested',
    'spam',
    'out_of_office',
    'uncategorized'
  ];

  useEffect(() => {
    setSuggestedReply(null);
    setShowReply(false);
  }, [email.id]);

  const handleCategoryChange = async (newCategory: string) => {
    try {
      await emailAPI.updateCategory(email.id, newCategory);
      onCategoryUpdate(email.id, newCategory);
      toast.success('Category updated successfully');
    } catch (error) {
      toast.error('Failed to update category');
    }
  };

  const handleGetSuggestedReply = async () => {
    setLoadingReply(true);
    try {
      const response = await emailAPI.getSuggestedReply(email.id);
      setSuggestedReply(response.data);
      setShowReply(true);
    } catch (error) {
      toast.error('Failed to generate suggested reply');
    } finally {
      setLoadingReply(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success('Copied to clipboard');
  };

  return (
    <div className="flex-1 bg-white overflow-y-auto">
      <div className="p-6 border-b border-gray-200">
        <div className="flex items-start justify-between mb-4">
          <div className="flex-1">
            <h1 className="text-xl font-semibold text-gray-900 mb-2">
              {email.subject}
            </h1>
            <div className="flex items-center space-x-4 text-sm text-gray-600">
              <span>From: {email.from}</span>
              <span>To: {email.to.join(', ')}</span>
              <span>{format(new Date(email.date), 'PPpp')}</span>
            </div>
          </div>
          
          <div className="flex items-center space-x-2">
            <select
              value={email.category || 'uncategorized'}
              onChange={(e) => handleCategoryChange(e.target.value)}
              className="text-sm border border-gray-300 rounded-md px-3 py-1"
            >
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category.replace('_', ' ').toUpperCase()}
                </option>
              ))}
            </select>
            
            <button
              onClick={handleGetSuggestedReply}
              disabled={loadingReply}
              className="btn-primary text-sm"
            >
              {loadingReply ? 'Generating...' : 'Suggest Reply'}
            </button>
          </div>
        </div>
        
        <div className="flex items-center space-x-4 text-sm">
          <span className="text-gray-500">Account: {email.accountId}</span>
          <span className="text-gray-500">Folder: {email.folder}</span>
          {email.confidence && (
            <span className="text-gray-500">
              AI Confidence: {Math.round(email.confidence * 100)}%
            </span>
          )}
        </div>
      </div>
      
      <div className="p-6">
        <div className="prose max-w-none">
          <div className="whitespace-pre-wrap text-gray-800 leading-relaxed">
            {email.body}
          </div>
        </div>
      </div>
      
      {showReply && suggestedReply && (
        <div className="border-t border-gray-200 p-6 bg-gray-50">
          <div className="mb-4">
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              Suggested Reply
            </h3>
            <div className="flex items-center space-x-2 text-sm text-gray-600 mb-4">
              <span>Confidence: {Math.round(suggestedReply.confidence * 100)}%</span>
              <span>•</span>
              <span>Context: {suggestedReply.context.length} similar emails</span>
            </div>
          </div>
          
          <div className="bg-white border border-gray-200 rounded-lg p-4 mb-4">
            <div className="whitespace-pre-wrap text-gray-800">
              {suggestedReply.reply}
            </div>
          </div>
          
          <div className="flex items-center space-x-2">
            <button
              onClick={() => copyToClipboard(suggestedReply.reply)}
              className="btn-primary text-sm"
            >
              Copy Reply
            </button>
            <button
              onClick={() => setShowReply(false)}
              className="btn-secondary text-sm"
            >
              Hide
            </button>
          </div>
          
          {suggestedReply.context.length > 0 && (
            <div className="mt-4">
              <h4 className="text-sm font-medium text-gray-700 mb-2">
                Similar Email Contexts:
              </h4>
              <ul className="text-sm text-gray-600 space-y-1">
                {suggestedReply.context.map((context, index) => (
                  <li key={index} className="truncate">
                    • {context}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default EmailDetail;