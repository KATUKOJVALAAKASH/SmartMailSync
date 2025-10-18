import React, { useState } from 'react';
import { SearchQuery } from '../lib/api';

interface SearchBarProps {
  onSearch: (query: SearchQuery) => void;
  accounts: string[];
  folders: string[];
}

const SearchBar: React.FC<SearchBarProps> = ({ onSearch, accounts, folders }) => {
  const [searchText, setSearchText] = useState('');
  const [selectedAccount, setSelectedAccount] = useState('');
  const [selectedFolder, setSelectedFolder] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');

  const categories = [
    { value: '', label: 'All Categories' },
    { value: 'interested', label: 'Interested' },
    { value: 'meeting_booked', label: 'Meeting Booked' },
    { value: 'not_interested', label: 'Not Interested' },
    { value: 'spam', label: 'Spam' },
    { value: 'out_of_office', label: 'Out of Office' },
    { value: 'uncategorized', label: 'Uncategorized' }
  ];

  const handleSearch = () => {
    const query: SearchQuery = {
      q: searchText || undefined,
      accountId: selectedAccount || undefined,
      folder: selectedFolder || undefined,
      category: selectedCategory || undefined,
      limit: 50
    };
    
    onSearch(query);
  };

  const handleClear = () => {
    setSearchText('');
    setSelectedAccount('');
    setSelectedFolder('');
    setSelectedCategory('');
    onSearch({ limit: 50 });
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  return (
    <div className="bg-white border-b border-gray-200 p-4">
      <div className="flex flex-col space-y-4">
        {/* Search Input */}
        <div className="flex-1">
          <input
            type="text"
            placeholder="Search emails by subject, body, or sender..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            onKeyPress={handleKeyPress}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
          />
        </div>
        
        {/* Filters */}
        <div className="flex flex-wrap gap-4">
          <select
            value={selectedAccount}
            onChange={(e) => setSelectedAccount(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-md text-sm"
          >
            <option value="">All Accounts</option>
            {accounts.map((account) => (
              <option key={account} value={account}>
                {account}
              </option>
            ))}
          </select>
          
          <select
            value={selectedFolder}
            onChange={(e) => setSelectedFolder(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-md text-sm"
          >
            <option value="">All Folders</option>
            {folders.map((folder) => (
              <option key={folder} value={folder}>
                {folder}
              </option>
            ))}
          </select>
          
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-md text-sm"
          >
            {categories.map((category) => (
              <option key={category.value} value={category.value}>
                {category.label}
              </option>
            ))}
          </select>
          
          <div className="flex space-x-2">
            <button
              onClick={handleSearch}
              className="btn-primary text-sm"
            >
              Search
            </button>
            <button
              onClick={handleClear}
              className="btn-secondary text-sm"
            >
              Clear
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SearchBar;