import React, { useState } from 'react';
import { MODELS_BY_ID } from '../data/models';
import type { Submission } from '../data/types';
import { assetUrl, repoBlobUrl } from '../utils/paths';
import { IconCube, IconExpand, IconExternal } from './Icons';

interface AutoMediaShowcaseProps {
  submissions: Submission[];
  onLaunchLive: (title: string, htmlSrc: string, repoPath: string) => void;
}

export const AutoMediaShowcase: React.FC<AutoMediaShowcaseProps> = ({
  submissions,
  onLaunchLive,
}) => {
  const [selectedModelId, setSelectedModelId] = useState<string>('all');
  const visible =
    selectedModelId === 'all'
      ? submissions
      : submissions.filter((s) => s.modelId === selectedModelId);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {submissions.length > 1 && (
        <div className="filter-bar" role="group" aria-label="Filtrar entrega por modelo">
          <button
            type="button"
            className={`filter-chip ${selectedModelId === 'all' ? 'is-active' : ''}`}
            onClick={() => setSelectedModelId('all')}
          >
            Todos ({submissions.length})
          </button>
          {submissions.map((sub) => {
            const m = MODELS_BY_ID[sub.modelId];
            return (
              <button
                key={sub.modelId}
                type="button"
                className={`filter-chip ${selectedModelId === sub.modelId ? 'is-active' : ''}`}
                onClick={() => setSelectedModelId(sub.modelId)}
              >
                <span
                  className="model-dot"
                  style={{
                    background: m?.accentDot || 'currentColor',
                    display: 'inline-block',
                    marginRight: 6,
                  }}
                />
                {sub.label}
              </button>
            );
          })}
        </div>
      )}

      <div
        className="benchmark-grid"
        style={{
          gridTemplateColumns:
            visible.length === 1 ? '1fr' : 'repeat(auto-fit, minmax(380px, 1fr))',
        }}
      >
        {visible.map((sub) => {
          const m = MODELS_BY_ID[sub.modelId];
          return (
            <article key={sub.modelId} className="sync-shell" style={{ display: 'flex', flexDirection: 'column' }}>
              <div className="sync-col-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className="model-dot" style={{ background: m?.accentDot || 'var(--accent)' }} />
                  <strong style={{ fontSize: '0.94rem' }}>{sub.label}</strong>
                  <span
                    className={`pill ${sub.mode === 'zcode-plugins' ? 'pill-accent' : ''}`}
                  >
                    {sub.mode === 'zcode-plugins' ? 'ZCode Plugins' : 'Base'}
                  </span>
                </div>
                <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>
                  {sub.deliverableSize}
                </span>
              </div>

              <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 14, flex: 1 }}>
                {sub.videoSrc && (
                  <div style={{ borderRadius: 'var(--radius-md)', overflow: 'hidden', background: '#08090c' }}>
                    <video
                      src={assetUrl(sub.videoSrc)}
                      controls
                      loop
                      playsInline
                      preload="metadata"
                      style={{ width: '100%', display: 'block', maxHeight: 420 }}
                    />
                  </div>
                )}

                {sub.screenshots && sub.screenshots.length > 0 && (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns:
                        sub.screenshots.length === 1 ? '1fr' : 'repeat(auto-fit, minmax(180px, 1fr))',
                      gap: 10,
                    }}
                  >
                    {sub.screenshots.map((shot) => (
                      <figure key={shot.id} style={{ margin: 0 }}>
                        <img
                          src={assetUrl(shot.src)}
                          alt={shot.label}
                          loading="lazy"
                          style={{
                            width: '100%',
                            borderRadius: 'var(--radius-sm)',
                            boxShadow: 'var(--ring-shadow)',
                            display: 'block',
                          }}
                        />
                        <figcaption
                          className="mono"
                          style={{ fontSize: '0.7rem', color: 'var(--muted)', marginTop: 4 }}
                        >
                          {shot.label}
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                )}

                {sub.svgVariants && sub.svgVariants.length > 0 && (
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                      gap: 10,
                    }}
                  >
                    {sub.svgVariants.map((sv) => (
                      <div
                        key={sv.id}
                        className="svg-canvas bg-paper"
                        style={{ height: 180, borderRadius: 'var(--radius-sm)' }}
                      >
                        <img src={assetUrl(sv.src)} alt={sv.label} />
                      </div>
                    ))}
                  </div>
                )}

                {sub.audioFiles && sub.audioFiles.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {sub.audioFiles.map((au) => (
                      <div
                        key={au.name}
                        style={{
                          padding: '10px 12px',
                          borderRadius: 'var(--radius-sm)',
                          background: 'var(--bg-subtle)',
                          boxShadow: 'var(--ring-shadow)',
                        }}
                      >
                        <div
                          className="mono"
                          style={{
                            fontSize: '0.74rem',
                            display: 'flex',
                            justifyContent: 'space-between',
                            marginBottom: 6,
                          }}
                        >
                          <span>{au.label}</span>
                          <span style={{ color: 'var(--muted)' }}>{au.sizeLabel}</span>
                        </div>
                        <audio controls src={assetUrl(au.src)} style={{ width: '100%' }} />
                      </div>
                    ))}
                  </div>
                )}

                {sub.liveHtmlSrc && !sub.videoSrc && !sub.screenshots?.length && (
                  <iframe
                    title={`${sub.label} — Sandbox`}
                    src={assetUrl(sub.liveHtmlSrc)}
                    className="sandbox-iframe"
                    style={{ height: 420, borderRadius: 'var(--radius-sm)' }}
                    sandbox="allow-scripts allow-same-origin allow-downloads"
                  />
                )}

                {sub.pluginsUsed && sub.pluginsUsed.length > 0 && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {sub.pluginsUsed.map((plugin) => (
                      <span key={plugin} className="pill pill-accent">
                        {plugin}
                      </span>
                    ))}
                  </div>
                )}

                <p style={{ fontSize: '0.84rem' }}>{sub.subtitle}</p>

                {sub.extraArtifacts && sub.extraArtifacts.length > 0 && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {sub.extraArtifacts.map((ex) => (
                      <a
                        key={ex.label}
                        href={assetUrl(ex.src)}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-secondary btn-sm"
                      >
                        {ex.ext}: {ex.label} ({ex.sizeLabel})
                        <IconExternal size={12} />
                      </a>
                    ))}
                  </div>
                )}

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 'auto', paddingTop: 6 }}>
                  {sub.liveHtmlSrc && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() =>
                        onLaunchLive(`Sandbox en vivo — ${sub.label}`, sub.liveHtmlSrc!, sub.repoPath)
                      }
                    >
                      {sub.videoSrc ? <IconCube size={14} /> : <IconExpand size={14} />}
                      Abrir en vivo
                    </button>
                  )}
                  <a
                    href={repoBlobUrl(sub.repoPath)}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-secondary btn-sm"
                  >
                    Carpeta GitHub
                    <IconExternal size={13} />
                  </a>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
