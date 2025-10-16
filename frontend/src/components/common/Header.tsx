import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

function Header() {
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="bg-blue-600 shadow-lg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <Link to="/incidents" className="text-white text-xl font-bold hover:text-blue-100 transition-colors">
            インシデント管理システム
          </Link>
          {isAuthenticated && (
            <div className="flex items-center space-x-6">
              <Link to="/incidents" className="text-white text-sm hover:text-blue-100 transition-colors">
                インシデント一覧
              </Link>
              <Link to="/analytics" className="text-white text-sm hover:text-blue-100 transition-colors">
                分析ダッシュボード
              </Link>
              <span className="text-white text-sm">{user?.name || user?.email}</span>
              <button
                onClick={handleLogout}
                className="text-white text-sm hover:text-blue-100 transition-colors"
              >
                ログアウト
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export default Header;
