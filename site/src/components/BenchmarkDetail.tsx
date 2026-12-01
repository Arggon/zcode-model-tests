import React, { useState } from 'react';
import { BENCHMARKS } from '../data/benchmarks';
import { MODELS_BY_ID } from '../data/models';
import type { Benchmark } from '../data/types';
import { assetUrl, repoBlobUrl } from '../utils/paths';
import { AutoMediaShowcase } from './AutoMediaShowcase';
import { CurtainCompare } from './CurtainCompare';
import { EngineeringShowcase } from './EngineeringShowcase';
import {
  IconArrowLeft,
  IconArrowRight,
  IconCube,
  IconExpand,
  IconExternal,
  IconLayers,
  IconPlay,
  IconSplit,
} from './Icons';
import { LiveSandboxModal } from './LiveSandboxModal';
import { MetricsMatrix } from './MetricsMatrix';
import { PromptCard } from './PromptCard';
import { SvgInspector } from './SvgInspector';
import { SyncVideoCompare } from './SyncVideoCompare';

interface BenchmarkDetailProps {
  benchmark: Benchmark;
  initialTab?: string;
  onBack: () => void;
  onSelectBenchmark: (id: string) => void;
}

export const BenchmarkDetail: React.FC<BenchmarkDetailProps> = ({
  benchmark,
  initialTab,
  onBack,
  onSelectBenchmark,
}) => {
  const defaultTab =
    benchmark.viewerKind === 'voxel-3d'
      ? initialTab === 'curtain'
        ? 'curtain'
        : 'sync'
      : 'primary';

  const [activeTab, setActiveTab] = useState<string>(defaultTab);
  const [sandboxModal, setSandboxModal] = useState<{
    title: string;
    htmlSrc: string;
    repoPath: string;
  } | null>(null);

  const otherBenchmarks = BENCHMARKS.filter((b) => b.id !== benchmark.id);

  return (
    <>
      <div className="detail-header">
        <div className="container">
          <button type="button" className="breadcrumb" onClick={onBack}>
            <IconArrowLeft size={14} />
            Volver al catálogo de pruebas
          </button>

          <div className="detail-head-grid">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <span className="pill pill-accent">{benchmark.code}</span>
                <span className="pill">{benchmark.categoryLabel}</span>
                <span className="pill">{benchmark.dateLabel}</span>
              </div>
              <h1 style={{ fontSize: 'clamp(1.85rem, 3.2vw, 2.7rem)' }}>{benchmark.title}</h1>
              <p style={{ maxWidth: '64ch', fontSize: '0.98rem' }}>{benchmark.summary}</p>
            </div>

            <div className="detail-meta-list">
              <div className="detail-meta-row">
                <span style={{ color: 'var(--muted)' }}>Entorno</span>
                <span className="mono" style={{ textAlign: 'right' }}>
                  {benchmark.harness}
                </span>
              </div>
              <div className="detail-meta-row">
                <span style={{ color: 'var(--muted)' }}>Modelos evaluados</span>
                <span className="mono">{benchmark.submissions.length}</span>
              </div>
              <div className="detail-meta-row">
                <span style={{ color: 'var(--muted)' }}>Estado del prompt</span>
                <span className="mono">
                  {benchmark.promptStatus === 'verified' ? 'Verificado' : 'Editable (pendiente)'}
                </span>
              </div>
              <div className="detail-meta-row">
                <span style={{ color: 'var(--muted)' }}>Entregas</span>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  {benchmark.submissions.map((s) => {
                    const m = MODELS_BY_ID[s.modelId];
                    return (
                      <span key={s.modelId} className="pill">
                        <span
                          className="model-dot"
                          style={{ background: m?.accentDot || 'var(--muted)' }}
                        />
                        {m?.name || s.label}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <section className="section-block" style={{ paddingTop: 28 }}>
        <div className="container">
          <PromptCard benchmark={benchmark} />

          {benchmark.viewerKind === 'voxel-3d' && (
            <>
              <div className="detail-tabs" role="tablist" aria-label="Modos de comparación 3D">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'sync'}
                  className={`detail-tab ${activeTab === 'sync' ? 'is-active' : ''}`}
                  onClick={() => setActiveTab('sync')}
                >
                  <IconPlay size={14} />
                  Videos sincronizados (3-up)
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'curtain'}
                  className={`detail-tab ${activeTab === 'curtain' ? 'is-active' : ''}`}
                  onClick={() => setActiveTab('curtain')}
                >
                  <IconSplit size={14} />
                  Cortina de stills (0s · 3s · 6s · 9s)
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'live3d'}
                  className={`detail-tab ${activeTab === 'live3d' ? 'is-active' : ''}`}
                  onClick={() => setActiveTab('live3d')}
                >
                  <IconCube size={14} />
                  Escenas 3D WebGL en vivo
                </button>
              </div>

              {activeTab === 'sync' && (
                <SyncVideoCompare
                  submissions={benchmark.submissions}
                  onLaunchLive={(title, htmlSrc, repoPath) =>
                    setSandboxModal({ title, htmlSrc, repoPath })
                  }
                />
              )}

              {activeTab === 'curtain' && (
                <CurtainCompare submissions={benchmark.submissions} />
              )}

              {activeTab === 'live3d' && (
                <div className="benchmark-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }}>
                  {benchmark.submissions.map((sub) => (
                    <div key={sub.modelId} className="info-panel">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <strong>{sub.label}</strong>
                          <span className={`pill ${sub.mode === 'zcode-plugins' ? 'pill-accent' : ''}`}>
                            {sub.mode === 'zcode-plugins' ? 'ZCode Plugins' : 'Base'}
                          </span>
                        </div>
                        <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>
                          {sub.metrics.htmlSize}
                        </span>
                      </div>
                      <p style={{ fontSize: '0.84rem' }}>{sub.subtitle}</p>
                      {sub.pluginsUsed && sub.pluginsUsed.length > 0 && (
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {sub.pluginsUsed.map((p) => (
                            <span key={p} className="pill">
                              plugin: {p}
                            </span>
                          ))}
                        </div>
                      )}
                      <div style={{ display: 'flex', gap: 8, marginTop: 'auto', paddingTop: 8 }}>
                        {sub.liveHtmlSrc && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() =>
                              setSandboxModal({
                                title: `Escena Three.js en vivo — ${sub.label}`,
                                htmlSrc: sub.liveHtmlSrc!,
                                repoPath: sub.repoPath,
                              })
                            }
                          >
                            <IconExpand size={13} />
                            Lanzar WebGL
                          </button>
                        )}
                        <a
                          href={repoBlobUrl(sub.repoPath)}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-secondary btn-sm"
                        >
                          Fuente
                          <IconExternal size={13} />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {benchmark.viewerKind === 'svg-compare' && (
            <SvgInspector submissions={benchmark.submissions} />
          )}

          {benchmark.viewerKind === 'live-sandbox' && benchmark.submissions[0]?.liveHtmlSrc && (
            <div className="sandbox-frame-shell">
              <div className="sandbox-bar">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="pill pill-accent">EJECUCIÓN EN VIVO</span>
                  <strong style={{ fontSize: '0.9rem' }}>
                    {benchmark.submissions[0].label} — {benchmark.shortTitle}
                  </strong>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() =>
                      setSandboxModal({
                        title: `${benchmark.title} (${benchmark.submissions[0].label})`,
                        htmlSrc: benchmark.submissions[0].liveHtmlSrc!,
                        repoPath: benchmark.submissions[0].repoPath,
                      })
                    }
                  >
                    <IconExpand size={13} />
                    Pantalla amplia
                  </button>
                  <a
                    href={repoBlobUrl(benchmark.submissions[0].repoPath)}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-secondary btn-sm"
                  >
                    Ver código
                    <IconExternal size={13} />
                  </a>
                </div>
              </div>
              <iframe
                title={benchmark.title}
                src={assetUrl(benchmark.submissions[0].liveHtmlSrc)}
                className="sandbox-iframe"
                sandbox="allow-scripts allow-same-origin allow-downloads"
              />
            </div>
          )}

          {benchmark.viewerKind === 'engineering' && benchmark.submissions[0] && (
            <EngineeringShowcase submission={benchmark.submissions[0]} />
          )}

          {benchmark.viewerKind === 'multimedia' && (
            <AutoMediaShowcase
              submissions={benchmark.submissions}
              onLaunchLive={(title, htmlSrc, repoPath) =>
                setSandboxModal({ title, htmlSrc, repoPath })
              }
            />
          )}

          <div style={{ marginTop: 32 }}>
            <div className="section-head" style={{ marginBottom: 16 }}>
              <div className="section-head-copy">
                <span className="eyebrow">
                  <IconLayers size={13} /> MATRIZ TÉCNICA COMPARATIVA
                </span>
                <h2>Métricas y entregables verificados</h2>
              </div>
            </div>
            <MetricsMatrix benchmark={benchmark} />
          </div>

          <div className="two-col-info">
            <div className="info-panel">
              <span className="eyebrow">CRITERIOS DE EVALUACIÓN</span>
              <ul className="bullet-list">
                {benchmark.evaluationFocus.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="info-panel">
              <span className="eyebrow">OBSERVACIONES CLAVE</span>
              <ul className="bullet-list">
                {benchmark.takeaways.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          <div style={{ marginTop: 36 }}>
            <span className="eyebrow" style={{ marginBottom: 14 }}>
              OTRAS PRUEBAS DEL LABORATORIO
            </span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {otherBenchmarks.map((ob) => (
                <button
                  key={ob.id}
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onSelectBenchmark(ob.id)}
                >
                  <span className="mono" style={{ color: 'var(--accent)' }}>
                    {ob.code}
                  </span>
                  {ob.shortTitle}
                  <IconArrowRight size={13} />
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <LiveSandboxModal item={sandboxModal} onClose={() => setSandboxModal(null)} />
    </>
  );
};
