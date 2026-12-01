import React, { useState } from 'react';
import { BENCHMARKS } from '../data/benchmarks';
import { AutoMediaShowcase } from './AutoMediaShowcase';
import { CurtainCompare } from './CurtainCompare';
import { IconArrowRight, IconPlay, IconSplit } from './Icons';
import { LiveSandboxModal } from './LiveSandboxModal';
import { MetricsMatrix } from './MetricsMatrix';
import { SvgInspector } from './SvgInspector';
import { SyncVideoCompare } from './SyncVideoCompare';

interface CompareStudioProps {
  onOpenBenchmark: (benchmarkId: string) => void;
}

export const CompareStudio: React.FC<CompareStudioProps> = ({ onOpenBenchmark }) => {
  const multiModelBenchmarks = BENCHMARKS.filter((b) => b.submissions.length > 1);
  const [selectedId, setSelectedId] = useState(multiModelBenchmarks[0]?.id ?? 'newyork-voxel');
  const [nyMode, setNyMode] = useState<'curtain' | 'sync'>('curtain');
  const [sandboxModal, setSandboxModal] = useState<{
    title: string;
    htmlSrc: string;
    repoPath: string;
  } | null>(null);

  const active =
    multiModelBenchmarks.find((b) => b.id === selectedId) ?? multiModelBenchmarks[0];

  if (!active) return null;

  return (
    <section className="section-block">
      <div className="container">
        <div className="section-head">
          <div className="section-head-copy">
            <span className="eyebrow">
              <span className="eyebrow-rule" />
              ESTUDIO DE COMPARACIÓN DIRECTA
            </span>
            <h2>Comparador lado a lado</h2>
            <p style={{ maxWidth: '64ch' }}>
              Inspecciona diferencias píxel a píxel entre modelos que resolvieron exactamente el
              mismo desafío bajo ZCode.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            {multiModelBenchmarks.map((b) => (
              <button
                key={b.id}
                type="button"
                className={`filter-chip ${active.id === b.id ? 'is-active' : ''}`}
                onClick={() => setSelectedId(b.id)}
              >
                {b.code} · {b.shortTitle}
              </button>
            ))}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onOpenBenchmark(active.id)}
            >
              Ver ficha completa
              <IconArrowRight size={13} />
            </button>
          </div>
        </div>

        {active.viewerKind === 'voxel-3d' && (
          <>
            <div className="detail-tabs" style={{ marginTop: 0 }}>
              <button
                type="button"
                className={`detail-tab ${nyMode === 'curtain' ? 'is-active' : ''}`}
                onClick={() => setNyMode('curtain')}
              >
                <IconSplit size={14} />
                Cortina interactiva (Stills)
              </button>
              <button
                type="button"
                className={`detail-tab ${nyMode === 'sync' ? 'is-active' : ''}`}
                onClick={() => setNyMode('sync')}
              >
                <IconPlay size={14} />
                Reproductor sincronizado (3-up)
              </button>
            </div>

            {nyMode === 'curtain' ? (
              <CurtainCompare submissions={active.submissions} />
            ) : (
              <SyncVideoCompare
                submissions={active.submissions}
                onLaunchLive={(title, htmlSrc, repoPath) =>
                  setSandboxModal({ title, htmlSrc, repoPath })
                }
              />
            )}
          </>
        )}

        {active.viewerKind === 'svg-compare' && (
          <SvgInspector submissions={active.submissions} />
        )}

        {active.viewerKind === 'multimedia' && (
          <AutoMediaShowcase
            submissions={active.submissions}
            onLaunchLive={(title, htmlSrc, repoPath) =>
              setSandboxModal({ title, htmlSrc, repoPath })
            }
          />
        )}

        <div style={{ marginTop: 28 }}>
          <MetricsMatrix benchmark={active} />
        </div>
      </div>

      <LiveSandboxModal item={sandboxModal} onClose={() => setSandboxModal(null)} />
    </section>
  );
};
