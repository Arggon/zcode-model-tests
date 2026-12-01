import React, { useEffect, useState } from 'react';
import { MODELS_BY_ID } from '../data/models';
import type { Benchmark } from '../data/types';
import { assetUrl, repoBlobUrl } from '../utils/paths';
import { IconExternal, IconFileText } from './Icons';

interface MetricsMatrixProps {
  benchmark: Benchmark;
}

export const MetricsMatrix: React.FC<MetricsMatrixProps> = ({ benchmark }) => {
  const subsWithNotes = benchmark.submissions.filter((s) => Boolean(s.notesArtifactPath));
  const [activeNotesModel, setActiveNotesModel] = useState<string>(
    subsWithNotes[0]?.modelId ?? ''
  );
  const [notesExpanded, setNotesExpanded] = useState(false);
  const [notesText, setNotesText] = useState('');

  const activeNotesSub = subsWithNotes.find((s) => s.modelId === activeNotesModel);

  useEffect(() => {
    if (!notesExpanded || !activeNotesSub?.notesArtifactPath) return;
    let cancelled = false;
    setNotesText('Cargando notas técnicas…');
    fetch(assetUrl(activeNotesSub.notesArtifactPath))
      .then((r) => r.text())
      .then((txt) => {
        if (!cancelled) setNotesText(txt);
      })
      .catch(() => {
        if (!cancelled) setNotesText('No se pudieron cargar las notas técnicas.');
      });
    return () => {
      cancelled = true;
    };
  }, [notesExpanded, activeNotesSub]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="matrix-wrap">
        <table className="matrix-table">
          <thead>
            <tr>
              <th>Modelo</th>
              {benchmark.metricColumns.map((col) => (
                <th key={col.key}>{col.label}</th>
              ))}
              <th>Fuente</th>
            </tr>
          </thead>
          <tbody>
            {benchmark.submissions.map((sub) => {
              const m = MODELS_BY_ID[sub.modelId];
              return (
                <tr key={sub.modelId}>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span
                        className="model-dot"
                        style={{ background: m?.accentDot || 'var(--muted)' }}
                      />
                      <strong>{sub.label}</strong>
                    </div>
                  </td>
                  {benchmark.metricColumns.map((col) => (
                    <td key={col.key} className={col.mono ? 'mono' : undefined}>
                      {sub.metrics[col.key] ?? '—'}
                    </td>
                  ))}
                  <td>
                    <a
                      href={repoBlobUrl(sub.repoPath)}
                      target="_blank"
                      rel="noreferrer"
                      className="mono"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: '0.76rem',
                        color: 'var(--accent)',
                      }}
                    >
                      GitHub
                      <IconExternal size={12} />
                    </a>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {subsWithNotes.length > 0 && (
        <div className="prompt-panel" style={{ marginBottom: 0 }}>
          <div className="prompt-head">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span className="eyebrow">
                <IconFileText size={13} /> DOCUMENTACIÓN ORIGINAL (NOTES.MD / README.MD)
              </span>
              {notesExpanded && subsWithNotes.length > 1 && (
                <div className="segmented">
                  {subsWithNotes.map((s) => (
                    <button
                      key={s.modelId}
                      type="button"
                      className={`seg-btn ${activeNotesModel === s.modelId ? 'is-active' : ''}`}
                      onClick={() => setActiveNotesModel(s.modelId)}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setNotesExpanded((v) => !v)}
            >
              {notesExpanded ? 'Ocultar notas' : 'Leer notas completas'}
            </button>
          </div>
          {notesExpanded && <pre className="code-block-pre">{notesText}</pre>}
        </div>
      )}
    </div>
  );
};
