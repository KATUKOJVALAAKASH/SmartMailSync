import React, { useState, useEffect } from 'react';
import { Toaster } from 'react-hot-toast';
import { io, Socket } from 'socket.io-client';
import EmailList from '../components/EmailList';
import EmailDetail from '../components/EmailDetail';
import SearchBar from '../components/SearchBar';
import { Email, SearchQuery, emailAPI } from '../lib/api';
import toast from 'react-hot-toast';

const HomePage: React.FC = () => {
  const [emails, setEmails] = useState<Email[]>([]);
  const [selectedEmail, setSelectedEmail] = useState<Email | null>(null);
  const [loading, setLoading] = useState(true);
  const [accounts, setAccounts] = useState<string[]>([]);
  const [folders] = useState<string[]>(['INBOX', 'Sent', 'Drafts', 'Spam']);
  const [stats, setStats] = useState<any>(null);
  const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    // Initialize socket connection
    const newSocket = io('http://localhost:3000');
    setSocket(newSocket);

    // Listen for new emails
    newSocket.on('newEmail', (email: Email) => {
      setEmails(prev => [email, ...prev]);
      toast.success(`New email from ${email.from}`);
    });

    // Load initial data
    loadInitialData();

    return () => {
      newSocket.close();
    };
  }, []);

  const loadInitialData = async () => {
    try {
      setLoading(true);
      
      // Load recent emails
      const emailsResponse = await emailAPI.getRecentEmails(50);
      setEmails(emailsResponse.data);
      
      // Load accounts
      const accountsResponse = await emailAPI.getAccounts();
      const accountIds = accountsResponse.data.accounts?.map((acc: any) => acc.accountId) || [];
      setAccounts(accountIds);
      
      // Load stats
      const statsResponse = await emailAPI.getStats();
      setStats(statsResponse.data);
      
    } catch (error) {
      console.error('Failed to load initial data:', error);
      toast.error('Failed to load emails');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async (query: SearchQuery) => {
    try {
      setLoading(true);
      const response = await emailAPI.searchEmails(query);
      setEmails(response.data);
      setSelectedEmail(null);
    } catch (error) {
      console.error('Search failed:', error);
      toast.error('Search failed');
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSelect = (email: Email) => {
    setSelectedEmail(email);
  };

  const handleCategoryUpdate = (emailId: string, category: string) => {
    setEmails(prev => 
      prev.map(email => 
        email.id === emailId ? { ...email, category } : email
      )
    );
    
    if (selectedEmail?.id === emailId) {
      setSelectedEmail(prev => prev ? { ...prev, category } : null);
    }
  };

  const getCategoryStats = () => {
    if (!stats?.elasticsearch?.by_category?.buckets) return {};
    
    return stats.elasticsearch.by_category.buckets.reduce((acc: any, bucket: any) => {
      acc[bucket.key] = bucket.doc_count;
      return acc;
    }, {});
  };

  const categoryStats = getCategoryStats();

  return (
    <div className="h-screen flex flex-col bg-gray-100">
      <Toaster position="top-right" />
      
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">Email Onebox</h1>
          
          <div className="flex items-center space-x-6">
            {/* Stats */}
            <div className="flex items-center space-x-4 text-sm">
              <span className="text-gray-600">
                Total: <span className="font-medium">{emails.length}</span>
              </span>
              <span className="text-green-600">
                Interested: <span className="font-medium">{categoryStats.interested || 0}</span>
              </span>
              <span className="text-blue-600">
                Meetings: <span className="font-medium">{categoryStats.meeting_booked || 0}</span>
              </span>
            </div>
            
            {/* Sync Status */}
            <div className="flex items-center space-x-2">
              <div className="w-2 h-2 bg-green-500 rounded-full"></div>
              <span className="text-sm text-gray-600">
                {accounts.length} accounts syncing
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Search Bar */}
      <SearchBar
        onSearch={handleSearch}
        accounts={accounts}
        folders={folders}
      />

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Email List */}
        <div className="w-1/3 min-w-0">
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-gray-500">Loading emails...</div>
            </div>
          ) : (
            <EmailList
              emails={emails}
              onEmailSelect={handleEmailSelect}
              selectedEmailId={selectedEmail?.id}
            />
          )}
        </div>

        {/* Email Detail */}
        <div className="flex-1 min-w-0">
          {selectedEmail ? (
            <EmailDetail
              email={selectedEmail}
              onCategoryUpdate={handleCategoryUpdate}
            />
          ) : (
            <div className="flex items-center justify-center h-full bg-white">
              <div className="text-center text-gray-500">
                <h3 className="text-lg font-medium mb-2">Select an email</h3>
                <p>Choose an email from the list to view details and get AI-powered reply suggestions</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 px-6 py-2">
        <div className="flex items-center justify-between text-sm text-gray-600">
          <span>Real-time email synchronization active</span>
          <span>Last updated: {new Date().toLocaleTimeString()}</span>
        </div>
      </footer>
    </div>
  );
};

export default HomePage;