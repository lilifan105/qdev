import React from 'react';
import { Link } from 'react-router-dom';
import './Header.css';

function Header() {
  return (
    <header className="header">
      <div className="header-content">
        <Link to="/incidents" className="header-logo">
          インシデント管理システム
        </Link>
      </div>
    </header>
  );
}

export default Header;
