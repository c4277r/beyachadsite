import React, { useState } from 'react';
import './Navbar.css';
import { KESHER_PAYMENT_URL } from '../lib/payment';

interface NavbarProps {
  onOpenContact?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  onOpenContact,
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const scrollToSection = (id: string) => {
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
    setIsMenuOpen(false);
  };

  const handleContactClick = () => {
    if (onOpenContact) {
      onOpenContact();
    }
  };

  return (
    <nav className="navbar" aria-label="ניווט ראשי">
      <button
        type="button"
        className="navbar-toggle"
        aria-label={isMenuOpen ? 'סגירת תפריט ניווט' : 'פתיחת תפריט ניווט'}
        aria-expanded={isMenuOpen}
        aria-controls="primary-navigation"
        onClick={() => setIsMenuOpen((open) => !open)}
      >
        <span />
        <span />
        <span />
      </button>
      <div id="primary-navigation" className={`navbar-menu ${isMenuOpen ? 'is-open' : ''}`}>
        <button 
          className="nav-button" 
          onClick={() => scrollToSection('about-us')}
        >
          אודותינו
        </button>

        <button 
          className="nav-button" 
          onClick={() => scrollToSection('our-work')}
        >
          העשיה שלנו
        </button>

        <button 
          className="nav-button" 
          onClick={() => scrollToSection('gallery')}
        >
          גלריה
        </button>

        <button 
          className="nav-button" 
          onClick={() => scrollToSection('words-of-kids')}
        >
          המלצות
        </button>

        <button 
          className="nav-button" 
          onClick={() => scrollToSection('faq')}
        >
          שאלות ותשובות
        </button>

        <button 
          className="nav-button" 
          onClick={handleContactClick}
        >
          צור קשר
        </button>
      </div>

      <div className="navbar-donate">
        <a
          href={KESHER_PAYMENT_URL}
          className="nav-button donate-button" 
        >
          תרום
        </a>
      </div>
    </nav>
  );
};

export default Navbar;