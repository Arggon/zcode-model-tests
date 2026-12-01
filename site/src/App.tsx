import React, { useCallback, useEffect, useState } from 'react';
import { BenchmarkDetail } from './components/BenchmarkDetail';
import { BenchmarkGrid } from './components/BenchmarkGrid';
import { CompareStudio } from './components/CompareStudio';
import { Header, type NavSection } from './components/Header';
import { HeroShowcase } from './components/HeroShowcase';
import { IconExternal } from './components/Icons';
import { MethodologyView } from './components/MethodologyView';
import { ModelsView } from './components/ModelsView';
import { SearchModal } from './components/SearchModal';
import { BENCHMARKS_BY_ID } from './data/benchmarks';
import { REPO_NAME, REPO_OWNER, REPO_URL } from './utils/paths';

type RouteState =
  | { view: 'home' }
  | { view: 'compare' }
  | { view: 'models'; modelId?: string | null }
  | { view: 'methodology' }
  | { view: 'benchmark'; id: string; tab?: string };

function parseHash(): RouteState {
  const raw = window.location.hash.replace(/^#\/?/, '');
  if (!raw) return { view: 'home' };
  const [head, second, third] = raw.split('/');
  if (head === 'compare') return { view: 'compare' };
  if (head === 'models') return { view: 'models', modelId: second || null };
  if (head === 'methodology') return { view: 'methodology' };
  if (head === 'test' && second && BENCHMARKS_BY_ID[second]) {
    return { view: 'benchmark', id: second, tab: third };
  }
  return { view: 'home' };
}

function writeHash(route: RouteState) {
  let target = '#/';
  if (route.view === 'compare') target = '#/compare';
  else if (route.view === 'models') target = route.modelId ? `#/models/${route.modelId}` : '#/models';
  else if (route.view === 'methodology') target = '#/methodology';
  else if (route.view === 'benchmark') {
    target = route.tab ? `#/test/${route.id}/${route.tab}` : `#/test/${route.id}`;
  }
  if (window.location.hash !== target) {
    window.location.hash = target;
  }
}

export const App: React.FC = () => {
  const [route, setRoute] = useState<RouteState>(() => parseHash());
  const [searchOpen, setSearchOpen] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const attr = document.documentElement.getAttribute('data-theme');
    return attr === 'light' ? 'light' : 'dark';
  });

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHash());
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (
        e.key === '/' &&
        !searchOpen &&
        !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
      ) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen]);

  const navigate = useCallback((next: RouteState) => {
    writeHash(next);
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleNavSection = (section: NavSection) => {
    if (section === 'home') navigate({ view: 'home' });
    if (section === 'compare') navigate({ view: 'compare' });
    if (section === 'models') navigate({ view: 'models' });
    if (section === 'methodology') navigate({ view: 'methodology' });
  };

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem('zcode-lab-theme', next);
    } catch {
      // ignore storage errors
    }
  };

  const activeNavSection: NavSection =
    route.view === 'benchmark' ? 'home' : route.view;

  return (
    <div className="page-shell">
      <Header
        activeSection={activeNavSection}
        theme={theme}
        onNavigate={handleNavSection}
        onToggleTheme={toggleTheme}
        onOpenSearch={() => setSearchOpen(true)}
      />

      <main>
        {route.view === 'home' && (
          <>
            <HeroShowcase
              onOpenBenchmark={(id, tab) => navigate({ view: 'benchmark', id, tab })}
              onOpenModels={() => navigate({ view: 'models' })}
            />
            <BenchmarkGrid
              onOpenBenchmark={(id) => navigate({ view: 'benchmark', id })}
            />
          </>
        )}

        {route.view === 'compare' && (
          <CompareStudio
            onOpenBenchmark={(id) => navigate({ view: 'benchmark', id })}
          />
        )}

        {route.view === 'models' && (
          <ModelsView
            highlightModelId={route.modelId}
            onOpenBenchmark={(id) => navigate({ view: 'benchmark', id })}
          />
        )}

        {route.view === 'methodology' && <MethodologyView />}

        {route.view === 'benchmark' && BENCHMARKS_BY_ID[route.id] && (
          <BenchmarkDetail
            key={`${route.id}-${route.tab || ''}`}
            benchmark={BENCHMARKS_BY_ID[route.id]}
            initialTab={route.tab}
            onBack={() => navigate({ view: 'home' })}
            onSelectBenchmark={(id) => navigate({ view: 'benchmark', id })}
          />
        )}
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <strong style={{ color: 'var(--fg)' }}>ZCode Model Lab</strong>
            <span className="mono">
              {REPO_OWNER}/{REPO_NAME}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
            <span>Artefactos servidos desde sus entregas originales</span>
            <a
              href={REPO_URL}
              target="_blank"
              rel="noreferrer"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--fg)' }}
            >
              GitHub
              <IconExternal size={13} />
            </a>
          </div>
        </div>
      </footer>

      <SearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelectBenchmark={(id) => navigate({ view: 'benchmark', id })}
        onSelectModel={(modelId) => navigate({ view: 'models', modelId })}
      />
    </div>
  );
};
