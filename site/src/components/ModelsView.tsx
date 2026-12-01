import React from 'react';
import { BENCHMARKS } from '../data/benchmarks';
import { MODELS } from '../data/models';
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
              Cada ficha resume las entregas reales almacenadas en este repositorio y las fortalezas
              observadas en ejecución, sin métricas inventadas.
            </p>
          </div>
        </div>

        <div className="models-grid">
          {MODELS.map((model) => {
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
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      <span className="model-dot" style={{ background: model.accentDot, width: 9, height: 9 }} />
                      <h3 style={{ fontSize: '1.25rem' }}>{model.name}</h3>
                    </div>
                    <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--muted)', marginTop: 4 }}>
                      {model.provider} · {model.family} · {model.tier}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    {model.unlabeled && <span className="pill pill-warn">Sin etiqueta</span>}
                    <span className="pill">
                      {participated.length} {participated.length === 1 ? 'prueba' : 'pruebas'}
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
