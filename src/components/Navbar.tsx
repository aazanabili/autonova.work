'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCar, faBars, faGlobe, faChevronDown, faMoon, faSun } from '@fortawesome/free-solid-svg-icons';
import { useLanguage } from '@/hooks/useLanguage';
import { useTheme } from '@/hooks/useTheme';
import { languageNames } from '@/lib/translations';
import { Language } from '@/types';

export default function Navbar() {
  const { language, setLanguage, t, isRTL } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.lang-switcher')) {
        setLangDropdownOpen(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  const handleLanguageChange = (lang: Language) => {
    setLanguage(lang);
    setLangDropdownOpen(false);
  };

  const navItems: Array<{ href: string; labelKey: string; isSpecial?: boolean }> = [
    { href: '/#home', labelKey: 'nav.home' },
    { href: '/cars', labelKey: 'nav.cars', isSpecial: true },
    { href: '/#services', labelKey: 'nav.services' },
    { href: '/#about', labelKey: 'nav.about' },
    { href: '/#contact', labelKey: 'nav.contact' },
  ];

  return (
    <nav className="navbar">
      <div className="nav-container">
        <Link href="/" className="logo">
          <FontAwesomeIcon icon={faCar} />
          AUTO<span>NOVA</span>
        </Link>

        <button 
          className="mobile-menu-btn" 
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          aria-label="Toggle menu"
        >
          <FontAwesomeIcon icon={faBars} />
        </button>

        <ul className={`nav-menu ${mobileMenuOpen ? 'active' : ''}`}>
          {navItems.map((item) => (
            <li key={item.href}>
              <a href={item.href} className={`nav-link ${item.isSpecial ? 'nav-link-special' : ''}`}>
                {item.isSpecial && (
                  <FontAwesomeIcon icon={faCar} className="special-icon" />
                )}
                <span>{t(item.labelKey)}</span>
              </a>
            </li>
          ))}

          <li className="lang-switcher">
            <button 
              className="lang-btn" 
              onClick={() => setLangDropdownOpen(!langDropdownOpen)}
            >
              <FontAwesomeIcon icon={faGlobe} />
              <span>{language.toUpperCase()}</span>
              <FontAwesomeIcon icon={faChevronDown} />
            </button>
            <div className={`lang-dropdown ${langDropdownOpen ? 'active' : ''}`}>
              {(Object.keys(languageNames) as Language[]).map((lang) => (
                <button
                  key={lang}
                  className={`lang-option ${language === lang ? 'active' : ''}`}
                  onClick={() => handleLanguageChange(lang)}
                >
                  <span>{languageNames[lang].flag}</span> {languageNames[lang].name}
                </button>
              ))}
            </div>
          </li>

          <li>
            <button 
              className="theme-toggle" 
              onClick={toggleTheme}
              aria-label="Toggle theme"
            >
              <FontAwesomeIcon icon={theme === 'dark' ? faMoon : faSun} />
            </button>
          </li>
        </ul>
      </div>
    </nav>
  );
}
