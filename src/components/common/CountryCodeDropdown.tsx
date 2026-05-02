import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import Icon from '../ui/Icon';
import { countries, Country } from '../../data/countries';

interface CountryCodeDropdownProps {
  selectedCountry: Country;
  onSelect: (country: Country) => void;
  className?: string;
}

const CountryCodeDropdown: React.FC<CountryCodeDropdownProps> = ({
  selectedCountry,
  onSelect,
  className = ''
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuRect, setMenuRect] = useState<{ top: number; left: number; width: number } | null>(null);

  // Filter countries based on search term
  const filteredCountries = countries.filter(country =>
    country.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    country.dialCode.includes(searchTerm) ||
    country.code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Close dropdown when clicking outside and lock scroll when open
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      const clickedInsideRoot = dropdownRef.current?.contains(target);
      const clickedInsideMenu = menuRef.current?.contains(target);
      if (!clickedInsideRoot && !clickedInsideMenu) {
        setIsOpen(false);
        setSearchTerm('');
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Focus search input and position menu when open; lock scroll with scrollbar compensation
  useLayoutEffect(() => {
    if (!isOpen) return;
    // Compute position based on button rect
    const updatePosition = () => {
      const btn = buttonRef.current;
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      setMenuRect({ top: rect.bottom + 4, left: rect.left, width: rect.width });
    };
    updatePosition();
    // lock scroll and compensate for scrollbar to avoid layout shift
    const originalOverflow = document.body.style.overflow;
    const originalPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }
    document.body.style.overflow = 'hidden';
    // Event listeners to keep position in sync
    const handleScroll = () => updatePosition();
    const handleResize = () => updatePosition();
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', handleResize);
    // Focus search after layout
    if (searchInputRef.current) {
      searchInputRef.current.focus();
    }
    return () => {
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleResize);
      document.body.style.overflow = originalOverflow;
      document.body.style.paddingRight = originalPaddingRight;
    };
  }, [isOpen]);

  // no portal positioning needed now

  const handleSelect = (country: Country) => {
    onSelect(country);
    setIsOpen(false);
    setSearchTerm('');
  };

  return (
    <div className={`relative isolate ${className}`} ref={dropdownRef}>
      {/* Selected Country Button */}
      <button
        ref={buttonRef}
        type="button"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => { e.stopPropagation(); setIsOpen(prev => !prev); }}
        className="flex items-center px-3 py-3 border border-brown-300 dark:border-brown-600 rounded-l-lg bg-brown-50 dark:bg-brown-700 hover:bg-brown-100 dark:hover:bg-brown-600 focus:ring-2 focus:ring-brown-500 focus:border-transparent transition-all"
      >
        <span className="text-lg mr-2">{selectedCountry.flag}</span>
        <span className="text-sm font-medium text-brown-700 dark:text-brown-300 mr-1">
          {selectedCountry.dialCode}
        </span>
        <Icon name="chevron-right" className={`h-4 w-4 text-brown-500 dark:text-brown-300 transition-transform ${isOpen ? 'rotate-90' : ''}`} />
      </button>

      {/* Dropdown Menu (local absolute, no portal to avoid layout issues) */}
      {isOpen && menuRect && createPortal(
        <>
          {/* Overlay to catch outside clicks and stabilize layout */}
          <div
            className="fixed inset-0 z-[999]"
            onClick={() => { setIsOpen(false); setSearchTerm(''); }}
          />
          <div
            className="fixed z-[1000]"
            style={{ top: `${menuRect.top}px`, left: `${menuRect.left}px`, width: `${menuRect.width}px` }}
            ref={menuRef}
          >
            <div className="mt-1 glass-element rounded-lg shadow-lg max-h-64 overflow-hidden pointer-events-auto transform-gpu">
              {/* Search Input */}
              <div className="p-3 border-b border-brown-200 dark:border-brown-700">
                <div className="relative">
                  <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-brown-400" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search countries..."
                    className="w-full pl-10 pr-4 py-2 text-sm glass-input rounded-md bg-white/70 dark:bg-brown-700/70 text-brown-900 dark:text-brown-100 focus:ring-2 focus:ring-brown-500 focus:border-transparent"
                  />
                </div>
              </div>
              {/* Countries List */}
              <div className="max-h-48 overflow-y-auto will-change-transform overscroll-contain" style={{ scrollbarGutter: 'stable' }}>
                {filteredCountries.length === 0 ? (
                  <div className="px-4 py-3 text-sm text-brown-500 dark:text-brown-400 text-center">No countries found</div>
                ) : (
                  filteredCountries.map((country) => (
                    <button
                      key={country.code}
                      type="button"
                      onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); handleSelect(country); }}
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleSelect(country); }}
                      className={`w-full flex items-center px-4 py-3 text-left hover:bg-brown-50/50 dark:hover:bg-brown-700/70 transition-colors ${
                        selectedCountry.code === country.code ? 'bg-brown-100/60 dark:bg-brown-700/70' : ''
                      }`}
                    >
                      <span className="text-lg mr-3">{country.flag}</span>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-brown-900 dark:text-brown-100 truncate">{country.name}</div>
                        <div className="text-xs text-brown-500 dark:text-brown-400">{country.dialCode}</div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        </>,
        document.body
      )}
    </div>
  );
};

export default CountryCodeDropdown;
