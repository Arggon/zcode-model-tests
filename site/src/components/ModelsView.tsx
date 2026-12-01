import React, { useState } from 'react';
import { BENCHMARKS } from '../data/benchmarks';
import { MODELS } from '../data/models';
import type { ExecutionMode } from '../data/types';
import { repoBlobUrl } from '../utils/paths';
import { IconArrowRight, IconExternal } from './Icons';

interface ModelsViewProps {
  highlightModelId?: string | null;
  onOpenBenchmark: (benchmarkId: string) => void;
}

export const ModelsView: React.FC<ModelsViewProps> = ({
  highlightModelId,
  onOpenBenchmark,
}) => {
  const [modeFilter, setModeFilter] = useState<'all' | ExecutionMode>('all');

  const visibleModels = MODELS.filter(
    (m) => modeFilter === 'all' || m.mode === modeFilter
  );

  return (
    <section className="section-block">
      <div className="container">
        <div className="section-head">
          <div className="section-head-copy">
            <span className="eyebrow">
              <span className="eyebrow-rule" />
              DIRECTORIO DE MODELOS
            </span>
            <h2>Modelos evaluados en ZCode</h2>
            <p style={{ maxWidth: '64ch' }}>
              Cada modelo se evalúa en dos entornos separados: <strong>Base</strong> (sin plugins de
              ZCode) y <strong>-ZCODE</strong> (con plugins oficiales activos). Las carpetas nuevas se
              descubren automáticamente en cada compilación.
            </p>
          </div>

          <div className="segmented" role="group" aria-label="Filtrar modelos por entorno">
            <button
              type="button"
              className={`seg-btn ${modeFilter === 'all' ? 'is-active' : ''}`}
              onClick={() => setModeFilter('all')}
            >
              Todos ({MODELS.length})
            </button>
            <button
              type="button"
              className={`seg-btn ${modeFilter === 'base' ? 'is-active' : ''}`}
              onClick={() => setModeFilter('base')}
            >
              Base ({MODELS.filter((m) => m.mode === 'base').length})
            </button>
            <button
              type="button"
              className={`seg-btn ${modeFilter === 'zcode-plugins' ? 'is-active' : ''}`}
              onClick={() => setModeFilter('zcode-plugins')}
            >
              ZCode Plugins ({MODELS.filter((m) => m.mode === 'zcode-plugins').length})
            </button>
          </div>
        </div>

        <div className="models-grid">
          {visibleModels.map((model) => {
            const participated = BENCHMARKS.filter((b) =>
              b.submissions.some((s) => s.modelId === model.id)
            );
            const isHighlighted = highlightModelId === model.id;

            return (
              <article
                key={model.id}
                className="model-card"
                style={
                  isHighlighted
                    ? { boxShadow: '0 0 0 1px var(--accent), var(--card-shadow)' }
                    : undefined
                }
              >
                <div className="model-card-head">
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>
                      <span
                        className="model-dot"
                        style={{ background: model.accentDot, width: 9, height: 9 }}
                      />
                      <h3 style={{ fontSize: '1.25rem' }}>{model.name}</h3>
                    </div>
                    <div
                      className="mono"
                      style={{ fontSize: '0.74rem', color: 'var(--muted)', marginTop: 4 }}
                    >
                      {model.provider} · {model.family} · {model.tier}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                    <span
                      className={`pill ${model.mode === 'zcode-plugins' ? 'pill-accent' : ''}`}
                    >
                      {model.mode === 'zcode-plugins' ? 'ZCode Plugins' : 'Base'}
                    </span>
                    <span className="pill">
                      {participated.length === 0
                        ? 'Listo para pruebas'
                        : `${participated.length} ${participated.length === 1 ? 'prueba' : 'pruebas'}`}
                    </span>
                  </div>
                </div>

                <p style={{ fontSize: '0.9rem' }}>{model.summary}</p>

                <ul className="bullet-list">
                  {model.strengths.map((st) => (
                    <li key={st}>{st}</li>
                  ))}
                </ul>

                <div className="model-links-row">
                  {participated.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => onOpenBenchmark(b.id)}
                    >
                      <span className="mono" style={{ color: 'var(--accent)' }}>
                        {b.code}
                      </span>
                      {b.shortTitle}
                      <IconArrowRight size={13} />
                    </button>
                  ))}
                  <a
                    href={repoBlobUrl(model.repoFolder)}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-secondary btn-sm"
                  >
                    {model.repoFolder}
                    <IconExternal size={13} />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
