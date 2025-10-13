import React from 'react';
import { Link } from 'react-router-dom';

function Header() {
  return (
    <header className="bg-blue-600 shadow-lg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <Link to="/incidents" className="text-white text-xl font-bold hover:text-blue-100 transition-colors">
            インシデント管理システム
          </Link>
        </div>
      </div>
    </header>
  );
}

export default Header;
