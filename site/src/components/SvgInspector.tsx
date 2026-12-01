import React, { useState } from 'react';
import { MODELS_BY_ID } from '../data/models';
import type { Submission } from '../data/types';
import { assetUrl, repoBlobUrl } from '../utils/paths';
import { IconCode, IconExternal } from './Icons';

interface SvgInspectorProps {
  submissions: Submission[];
}

type CanvasBg = 'bg-paper' | 'bg-dark' | 'bg-checker';

export const SvgInspector: React.FC<SvgInspectorProps> = ({ submissions }) => {
  const [canvasBg, setCanvasBg] = useState<CanvasBg>('bg-paper');
  const [zoom, setZoom] = useState<number>(1);
  const [activeVariantByModel, setActiveVariantByModel] = useState<Record<string, string>>(() =>
    Object.fromEntries(submissions.map((s) => [s.modelId, s.svgVariants?.[0]?.id ?? '']))
  );
  const [codeInspect, setCodeInspect] = useState<{ title: string; content: string } | null>(null);
  const [loadingCode, setLoadingCode] = useState(false);

  const inspectSvgSource = async (title: string, path: string) => {
    setLoadingCode(true);
    try {
      const res = await fetch(assetUrl(path));
      const text = await res.text();
      setCodeInspect({ title, content: text });
    } catch {
      setCodeInspect({ title, content: 'No se pudo cargar el código fuente SVG.' });
    } finally {
      setLoadingCode(false);
    }
  };

  return (
    <div className="sync-shell">
      <div className="svg-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span className="eyebrow">LIENZO DE INSPECCIÓN</span>
          <div className="segmented" role="group" aria-label="Color de fondo del lienzo">
            <button
              type="button"
              className={`seg-btn ${canvasBg === 'bg-paper' ? 'is-active' : ''}`}
              onClick={() => setCanvasBg('bg-paper')}
            >
              Papel
            </button>
            <button
              type="button"
              className={`seg-btn ${canvasBg === 'bg-dark' ? 'is-active' : ''}`}
              onClick={() => setCanvasBg('bg-dark')}
            >
              Oscuro
            </button>
            <button
              type="button"
              className={`seg-btn ${canvasBg === 'bg-checker' ? 'is-active' : ''}`}
              onClick={() => setCanvasBg('bg-checker')}
            >
              Transparencia
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="eyebrow">ZOOM</span>
          <div className="segmented" role="group" aria-label="Nivel de zoom">
            {[1, 1.35, 1.75].map((z) => (
              <button
                key={z}
                type="button"
                className={`seg-btn ${zoom === z ? 'is-active' : ''}`}
                onClick={() => setZoom(z)}
              >
                {Math.round(z * 100)}%
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="svg-grid">
        {submissions.map((sub) => {
          const m = MODELS_BY_ID[sub.modelId];
          const variants = sub.svgVariants ?? [];
          const currentVariant =
            variants.find((v) => v.id === activeVariantByModel[sub.modelId]) ?? variants[0];

          return (
            <div key={sub.modelId} className="svg-card">
              <div className="sync-col-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="model-dot" style={{ background: m?.accentDot || 'var(--accent)' }} />
                  <strong style={{ fontSize: '0.9rem' }}>{sub.label}</strong>
                </div>
                <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>
                  {currentVariant?.sizeLabel}
                </span>
              </div>

              <div className={`svg-canvas ${canvasBg}`}>
                {currentVariant?.kind === 'video' ? (
                  <video
                    key={currentVariant.src}
                    src={assetUrl(currentVariant.src)}
                    controls
                    loop
                    muted
                    autoPlay
                    playsInline
                    style={{ maxHeight: '100%', maxWidth: '100%' }}
                  />
                ) : currentVariant?.kind === 'animated-svg' ? (
                  <object
                    key={currentVariant.src}
                    type="image/svg+xml"
                    data={assetUrl(currentVariant.src)}
                    aria-label={`${sub.label} — ${currentVariant.label}`}
                    style={{
                      width: '100%',
                      height: '100%',
                      transform: `scale(${zoom})`,
                      pointerEvents: 'none',
                    }}
                  >
                    <img
                      src={assetUrl(currentVariant.src)}
                      alt={`${sub.label} — ${currentVariant.label}`}
                      style={{ transform: `scale(${zoom})` }}
                    />
                  </object>
                ) : currentVariant ? (
                  <img
                    key={currentVariant.src}
                    src={assetUrl(currentVariant.src)}
                    alt={`${sub.label} — ${currentVariant.label}`}
                    style={{ transform: `scale(${zoom})` }}
                  />
                ) : null}
              </div>

              <div className="variant-tabs">
                {variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    className={`variant-btn ${currentVariant?.id === v.id ? 'is-active' : ''}`}
                    onClick={() =>
                      setActiveVariantByModel((prev) => ({ ...prev, [sub.modelId]: v.id }))
                    }
                  >
                    {v.label}
                  </button>
                ))}
              </div>

              <div className="sync-col-foot">
                <p style={{ fontSize: '0.8rem' }}>{currentVariant?.note || sub.subtitle}</p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                  {currentVariant?.sourceCodePath && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={loadingCode}
                      onClick={() =>
                        inspectSvgSource(
                          `${sub.label} · ${currentVariant.label}`,
                          currentVariant.sourceCodePath!
                        )
                      }
                    >
                      <IconCode size={14} />
                      Ver código SVG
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
            </div>
          );
        })}
      </div>

      {codeInspect && (
        <div style={{ borderTop: '1px solid var(--border)' }}>
          <div className="prompt-head">
            <span className="mono" style={{ fontSize: '0.78rem' }}>
              {codeInspect.title}
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setCodeInspect(null)}
            >
              Cerrar código
            </button>
          </div>
          <pre className="code-block-pre">{codeInspect.content}</pre>
        </div>
      )}
    </div>
  );
};
