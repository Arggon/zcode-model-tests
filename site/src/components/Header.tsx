import React from 'react';
import { REPO_URL } from '../utils/paths';
import { IconGithub, IconLogo, IconMoon, IconSearch, IconSun } from './Icons';

export type NavSection = 'home' | 'compare' | 'models' | 'methodology';

interface HeaderProps {
  activeSection: NavSection;
  theme: 'dark' | 'light';
  onNavigate: (section: NavSection) => void;
  onToggleTheme: () => void;
  onOpenSearch: () => void;
}

const NAV_ITEMS: { id: NavSection; label: string }[] = [
  { id: 'home', label: 'Pruebas' },
  { id: 'compare', label: 'Comparador' },
  { id: 'models', label: 'Modelos' },
  { id: 'methodology', label: 'Metodología' },
];

export const Header: React.FC<HeaderProps> = ({
  activeSection,
  theme,
  onNavigate,
  onToggleTheme,
  onOpenSearch,
}) => {
  return (
    <>
      <header className="site-header">
        <div className="container header-inner">
          <a
            href="#/"
            className="brand-link"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('home');
            }}
          >
            <span className="brand-mark">
              <IconLogo size={15} />
            </span>
            <span>ZCode Model Lab</span>
            <span className="brand-sub">EVAL ATLAS</span>
          </a>

          <nav className="nav-links" aria-label="Navegación principal">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`nav-btn ${activeSection === item.id ? 'is-active' : ''}`}
                aria-current={activeSection === item.id ? 'page' : undefined}
                onClick={() => onNavigate(item.id)}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="header-actions">
            <button
              type="button"
              className="search-trigger"
              onClick={onOpenSearch}
              aria-label="Buscar pruebas o modelos"
            >
              <IconSearch size={14} />
              <span className="search-label">Buscar…</span>
              <span className="kbd">⌘K</span>
            </button>

            <button
              type="button"
              className="icon-btn"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
              title={theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
            >
              {theme === 'dark' ? <IconSun size={16} /> : <IconMoon size={16} />}
            </button>

            <a
              href={REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="icon-btn"
              aria-label="Abrir repositorio público en GitHub"
              title="GitHub: Arggon/zcode-model-tests"
            >
              <IconGithub size={16} />
            </a>
          </div>
        </div>
      </header>

      <nav className="mobile-nav" aria-label="Navegación móvil">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`nav-btn ${activeSection === item.id ? 'is-active' : ''}`}
            onClick={() => onNavigate(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>
    </>
  );
};
