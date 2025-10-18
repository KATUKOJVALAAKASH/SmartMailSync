import React from 'react';
import { format } from 'date-fns';
import { Email } from '../lib/api';

interface EmailListProps {
  emails: Email[];
  onEmailSelect: (email: Email) => void;
  selectedEmailId?: string;
}

const EmailList: React.FC<EmailListProps> = ({ emails, onEmailSelect, selectedEmailId }) => {
  const getCategoryBadge = (category?: string) => {
    if (!category) return null;
    
    return (
      <span className={`category-badge category-${category}`}>
        {category.replace('_', ' ').toUpperCase()}
      </span>
    );
  };

  const truncateText = (text: string, maxLength: number) => {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
  };

  return (
    <div className="bg-white border-r border-gray-200 h-full overflow-y-auto">
      <div className="p-4 border-b border-gray-200">
        <h2 className="text-lg font-semibold text-gray-900">Emails ({emails.length})</h2>
      </div>
      
      <div className="divide-y divide-gray-100">
        {emails.map((email) => (
          <div
            key={email.id}
            className={`email-item ${selectedEmailId === email.id ? 'bg-blue-50 border-l-4 border-l-blue-500' : ''}`}
            onClick={() => onEmailSelect(email)}
          >
            <div className="flex items-start justify-between">
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-sm font-medium text-gray-900 truncate">
                    {email.from}
                  </p>
                  <div className="flex items-center space-x-2">
                    {getCategoryBadge(email.category)}
                    <span className="text-xs text-gray-500">
                      {format(new Date(email.date), 'MMM d, HH:mm')}
                    </span>
                  </div>
                </div>
                
                <p className="text-sm font-medium text-gray-800 mb-1">
                  {truncateText(email.subject, 60)}
                </p>
                
                <p className="text-sm text-gray-600">
                  {truncateText(email.body, 100)}
                </p>
                
                <div className="flex items-center justify-between mt-2">
                  <span className="text-xs text-gray-500">
                    {email.accountId} • {email.folder}
                  </span>
                  {email.confidence && (
                    <span className="text-xs text-gray-500">
                      {Math.round(email.confidence * 100)}% confidence
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        ))}
        
        {emails.length === 0 && (
          <div className="p-8 text-center text-gray-500">
            <p>No emails found</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default EmailList;