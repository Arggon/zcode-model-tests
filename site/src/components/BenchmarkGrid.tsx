import React, { useMemo, useState } from 'react';
import { BENCHMARKS } from '../data/benchmarks';
import { MODELS, MODELS_BY_ID } from '../data/models';
import type { Benchmark, BenchmarkCategory, ExecutionMode } from '../data/types';
import { assetUrl } from '../utils/paths';
import { IconArrowRight } from './Icons';

interface BenchmarkGridProps {
  onOpenBenchmark: (benchmarkId: string) => void;
  initialModelFilter?: string | null;
}

const ALL_CATEGORIES: { id: 'all' | BenchmarkCategory; label: string }[] = [
  { id: 'all', label: 'Todas' },
  { id: '3d-webgl', label: '3D / WebGL' },
  { id: 'svg-animation', label: 'SVG / Animación' },
  { id: 'zcode-plugins', label: 'ZCode Plugins' },
  { id: 'multimedia', label: 'Multimedia / Lab' },
  { id: 'generative-art', label: 'Arte generativo' },
  { id: 'fullstack-engineering', label: 'Ingeniería Full-Stack' },
];

const CATEGORIES = ALL_CATEGORIES.filter(
  (c) => c.id === 'all' || BENCHMARKS.some((b) => b.category === c.id)
);

const CardPreview: React.FC<{ benchmark: Benchmark }> = ({ benchmark }) => {
  if (benchmark.viewerKind === 'voxel-3d') {
    return (
      <div className="card-preview-trio">
        {benchmark.submissions.slice(0, 3).map((sub) => {
          const still = sub.stills?.[1] ?? sub.stills?.[0];
          return still ? (
            <img
              key={sub.modelId}
              src={assetUrl(still.src)}
              alt={`Captura ${benchmark.shortTitle} — ${sub.label}`}
              loading="lazy"
            />
          ) : null;
        })}
      </div>
    );
  }

  if (benchmark.viewerKind === 'svg-compare') {
    return (
      <div className="card-preview-svg-trio">
        {benchmark.submissions.slice(0, 3).map((sub) => {
          const firstSvg = sub.svgVariants?.find(
            (v) => v.kind === 'animated-svg' || v.kind === 'static-svg'
          );
          return (
            <div key={sub.modelId} className="card-preview-svg-cell">
              {firstSvg && (
                <img
                  src={assetUrl(firstSvg.src)}
                  alt={`${benchmark.shortTitle} — ${sub.label}`}
                  loading="lazy"
                />
              )}
            </div>
          );
        })}
      </div>
    );
  }

  const firstShot = benchmark.submissions.find((s) => s.screenshots?.[0])?.screenshots?.[0];
  if (firstShot) {
    return (
      <img
        className="card-preview-single"
        src={assetUrl(firstShot.src)}
        alt={`Captura de ${benchmark.shortTitle}`}
        loading="lazy"
      />
    );
  }

  const firstStill = benchmark.submissions.find((s) => s.stills?.[0])?.stills?.[0];
  if (firstStill) {
    return (
      <img
        className="card-preview-single"
        src={assetUrl(firstStill.src)}
        alt={`Fotograma de ${benchmark.shortTitle}`}
        loading="lazy"
      />
    );
  }

  return (
    <div className="card-preview-aurora">
      <span className="mono" style={{ fontSize: '0.72rem', letterSpacing: '0.08em', opacity: 0.78 }}>
        {benchmark.categoryLabel.toUpperCase()}
      </span>
      <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem', fontWeight: 600 }}>
        {benchmark.shortTitle}
      </div>
    </div>
  );
};

export const BenchmarkGrid: React.FC<BenchmarkGridProps> = ({
  onOpenBenchmark,
  initialModelFilter = null,
}) => {
  const [category, setCategory] = useState<'all' | BenchmarkCategory>('all');
  const [modeFilter, setModeFilter] = useState<'all' | ExecutionMode>('all');
  const [modelFilter, setModelFilter] = useState<string>(initialModelFilter || 'all');

  const filtered = useMemo(() => {
    return BENCHMARKS.filter((b) => {
      if (category !== 'all' && b.category !== category) return false;
      if (modeFilter !== 'all' && !b.submissions.some((s) => s.mode === modeFilter)) {
        return false;
      }
      if (modelFilter !== 'all' && !b.submissions.some((s) => s.modelId === modelFilter)) {
        return false;
      }
      return true;
    });
  }, [category, modeFilter, modelFilter]);

  return (
    <section className="section-block" id="pruebas">
      <div className="container">
        <div className="section-head">
          <div className="section-head-copy">
            <span className="eyebrow">
              <span className="eyebrow-rule" />
              CATÁLOGO DE PRUEBAS
            </span>
            <h2>Todos los experimentos y entregas</h2>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <div className="filter-bar" role="group" aria-label="Filtrar por categoría">
              {CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`filter-chip ${category === c.id ? 'is-active' : ''}`}
                  onClick={() => setCategory(c.id)}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="segmented" role="group" aria-label="Filtrar por entorno ZCode">
              <button
                type="button"
                className={`seg-btn ${modeFilter === 'all' ? 'is-active' : ''}`}
                onClick={() => setModeFilter('all')}
              >
                Todos
              </button>
              <button
                type="button"
                className={`seg-btn ${modeFilter === 'base' ? 'is-active' : ''}`}
                onClick={() => setModeFilter('base')}
              >
                Base
              </button>
              <button
                type="button"
                className={`seg-btn ${modeFilter === 'zcode-plugins' ? 'is-active' : ''}`}
                onClick={() => setModeFilter('zcode-plugins')}
              >
                ZCode Plugins
              </button>
            </div>

            <select
              className="select-control"
              aria-label="Filtrar por modelo"
              value={modelFilter}
              onChange={(e) => setModelFilter(e.target.value)}
            >
              <option value="all">Todos los modelos</option>
              {MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="benchmark-grid">
          {filtered.map((b) => (
            <button
              key={b.id}
              type="button"
              className="benchmark-card"
              onClick={() => onOpenBenchmark(b.id)}
            >
              <div className="card-preview">
                <CardPreview benchmark={b} />
              </div>

              <div className="card-body">
                <div className="card-meta-row">
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span className="pill pill-accent">{b.code}</span>
                    <span className="pill">{b.categoryLabel}</span>
                    {b.submissions.length > 1 && (
                      <span className="pill">{b.submissions.length} entregas</span>
                    )}
                    {b.submissions.some((s) => s.mode === 'zcode-plugins') && (
                      <span className="pill pill-success">ZCode Plugins</span>
                    )}
                  </div>
                  <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>
                    {b.dateLabel}
                  </span>
                </div>

                <h3>{b.title}</h3>
                <p className="card-summary">{b.summary}</p>

                <div className="card-footer">
                  <div className="model-chips">
                    {b.submissions.map((sub) => {
                      const m = MODELS_BY_ID[sub.modelId];
                      return (
                        <span key={sub.modelId} className="pill">
                          <span
                            className="model-dot"
                            style={{ background: m?.accentDot || 'var(--muted)' }}
                          />
                          {m?.name || sub.label}
                        </span>
                      );
                    })}
                  </div>
                  <span className="card-cta">
                    Abrir
                    <IconArrowRight size={14} />
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>

        {filtered.length === 0 && (
          <div className="info-panel" style={{ textAlign: 'center', alignItems: 'center' }}>
            <p>
              {modeFilter === 'zcode-plugins'
                ? 'Todavía no hay entregas generadas en las carpetas -ZCODE. En cuanto generes una prueba allí, aparecerá aquí automáticamente al compilar.'
                : 'No hay pruebas que coincidan con los filtros actuales.'}
            </p>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setCategory('all');
                setModeFilter('all');
                setModelFilter('all');
              }}
            >
              Restablecer filtros
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
