import React, { useEffect, useState } from 'react';
import type { Submission } from '../data/types';
import { assetUrl, repoBlobUrl } from '../utils/paths';
import { CurtainCompare } from './CurtainCompare';
import { IconCode, IconExternal, IconSplit } from './Icons';

interface EngineeringShowcaseProps {
  submission: Submission;
}

export const EngineeringShowcase: React.FC<EngineeringShowcaseProps> = ({ submission }) => {
  const screenshots = submission.screenshots ?? [];
  const codeFiles = submission.codeFiles ?? [];
  const [viewMode, setViewMode] = useState<string>(screenshots[0]?.id ?? 'curtain');
  const [selectedCodeIdx, setSelectedCodeIdx] = useState(0);
  const [codeContent, setCodeContent] = useState<string>('Cargando código fuente…');

  const activeFile = codeFiles[selectedCodeIdx];

  useEffect(() => {
    if (!activeFile) return;
    let cancelled = false;
    setCodeContent('Cargando código fuente…');
    fetch(assetUrl(activeFile.artifactPath))
      .then((r) => r.text())
      .then((txt) => {
        if (!cancelled) setCodeContent(txt);
      })
      .catch(() => {
        if (!cancelled) setCodeContent('No se pudo cargar el archivo fuente.');
      });
    return () => {
      cancelled = true;
    };
  }, [activeFile]);

  const activeShot = screenshots.find((s) => s.id === viewMode);
  const beforeShot = screenshots[0];
  const afterShot = screenshots[2] ?? screenshots[1];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div className="sync-shell">
        <div className="sync-controls" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="eyebrow">EVIDENCIA REAL EN EJECUCIÓN</span>
            <div className="segmented" role="tablist" aria-label="Vistas capturadas de CodeLens Live">
              {screenshots.map((sh) => (
                <button
                  key={sh.id}
                  type="button"
                  role="tab"
                  aria-selected={viewMode === sh.id}
                  className={`seg-btn ${viewMode === sh.id ? 'is-active' : ''}`}
                  onClick={() => setViewMode(sh.id)}
                >
                  {sh.label}
                </button>
              ))}
              {beforeShot && afterShot && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'curtain'}
                  className={`seg-btn ${viewMode === 'curtain' ? 'is-active' : ''}`}
                  onClick={() => setViewMode('curtain')}
                >
                  <IconSplit size={12} /> Antes vs Después
                </button>
              )}
            </div>
          </div>

          <a
            href={repoBlobUrl(submission.repoPath)}
            target="_blank"
            rel="noreferrer"
            className="btn btn-secondary btn-sm"
          >
            Ver proyecto en GitHub
            <IconExternal size={13} />
          </a>
        </div>

        {viewMode === 'curtain' && beforeShot && afterShot ? (
          <CurtainCompare
            customPair={{
              leftLabel: beforeShot.label,
              rightLabel: afterShot.label,
              leftSrc: beforeShot.src,
              rightSrc: afterShot.src,
              landscape: true,
            }}
          />
        ) : activeShot ? (
          <div style={{ padding: 20, background: 'var(--bg-subtle)' }}>
            <div
              style={{
                borderRadius: 'var(--radius-md)',
                overflow: 'hidden',
                boxShadow: 'var(--card-shadow)',
              }}
            >
              <img
                src={assetUrl(activeShot.src)}
                alt={activeShot.label}
                style={{ width: '100%', display: 'block' }}
              />
            </div>
            <p style={{ marginTop: 12, fontSize: '0.86rem' }}>{activeShot.caption}</p>
          </div>
        ) : null}
      </div>

      {codeFiles.length > 0 && (
        <div className="sync-shell">
          <div className="sync-controls" style={{ justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span className="eyebrow">
                <IconCode size={13} /> INSPECTOR DE CÓDIGO FUENTE
              </span>
              <div className="segmented" role="tablist" aria-label="Archivos clave del proyecto">
                {codeFiles.map((f, idx) => (
                  <button
                    key={f.label}
                    type="button"
                    role="tab"
                    aria-selected={selectedCodeIdx === idx}
                    className={`seg-btn ${selectedCodeIdx === idx ? 'is-active' : ''}`}
                    onClick={() => setSelectedCodeIdx(idx)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {activeFile && (
              <a
                href={repoBlobUrl(activeFile.repoPath)}
                target="_blank"
                rel="noreferrer"
                className="btn btn-secondary btn-sm"
              >
                Abrir archivo
                <IconExternal size={13} />
              </a>
            )}
          </div>

          {activeFile && (
            <div
              style={{
                padding: '10px 16px',
                borderBottom: '1px solid var(--border)',
                fontSize: '0.82rem',
                color: 'var(--fg-secondary)',
                display: 'flex',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <span>{activeFile.description}</span>
              <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>
                cd HungerGDemo &amp;&amp; npm start
              </span>
            </div>
          )}

          <pre className="code-block-pre">{codeContent}</pre>
        </div>
      )}
    </div>
  );
};
