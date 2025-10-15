import React from 'react';
import { useAuth } from '../contexts/AuthContext';

const ReadOnlyBanner: React.FC = () => {
  const { user } = useAuth();
  
  if (user?.role !== 'ReadOnly') {
    return null;
  }
  
  return (
    <div className="bg-blue-100 border-l-4 border-blue-500 text-blue-700 p-4 mb-4">
      <p className="flex items-center">
        <span className="mr-2">ℹ️</span>
        読み取り専用モードです。インシデントの作成・編集はできません。
      </p>
    </div>
  );
};

export default ReadOnlyBanner;
