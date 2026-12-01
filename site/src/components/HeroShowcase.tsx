import React, { useEffect, useRef, useState } from 'react';
import { BENCHMARKS } from '../data/benchmarks';
import { CATALOG_STATS, MODELS, MODELS_BY_ID } from '../data/models';
import { assetUrl } from '../utils/paths';
import { IconArrowRight, IconPause, IconPlay, IconSplit } from './Icons';

interface HeroShowcaseProps {
  onOpenBenchmark: (benchmarkId: string, initialTab?: string) => void;
  onOpenModels: () => void;
}

export const HeroShowcase: React.FC<HeroShowcaseProps> = ({
  onOpenBenchmark,
  onOpenModels,
}) => {
  const featured = BENCHMARKS[0];
  const hasZcode = featured.submissions.some((s) => s.mode === 'zcode-plugins');
  const hasBase = featured.submissions.some((s) => s.mode === 'base');
  const [stageMode, setStageMode] = useState<'zcode-plugins' | 'base'>(
    hasZcode ? 'zcode-plugins' : 'base'
  );
  const stageSubs = featured.submissions
    .filter((s) => s.mode === stageMode)
    .slice(0, 3);
  const visibleSubs = stageSubs.length > 0 ? stageSubs : featured.submissions.slice(0, 3);

  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const [playing, setPlaying] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setPlaying(false);
    }
  }, []);

  useEffect(() => {
    setCurrentTime(0);
    videoRefs.current.forEach((v) => {
      if (!v) return;
      v.currentTime = 0;
      if (playing) {
        v.play().catch(() => {});
      } else {
        v.pause();
      }
    });
  }, [playing, stageMode]);

  const togglePlayback = () => {
    const next = !playing;
    if (next) {
      const lead = videoRefs.current[0];
      const t = lead ? lead.currentTime : 0;
      videoRefs.current.forEach((v) => {
        if (v && Math.abs(v.currentTime - t) > 0.08) {
          v.currentTime = t;
        }
      });
    }
    setPlaying(next);
  };

  return (
    <section className="hero-section">
      <div className="container">
        <div className="hero-top">
          <div className="hero-copy">
            <span className="eyebrow">
              <span className="eyebrow-rule" />
              LABORATORIO DE EVALUACIÓN CON ZCODE
            </span>
            <h1>
              Pruebas reales de modelos,{' '}
              <span className="serif-accent">cara a cara</span> sin maquillaje.
            </h1>
            <p className="hero-lead">
              Archivo público y vivo de benchmarks ejecutados con ZCode. Inspecciona prompts,
              reproduce renders 3D sincronizados, compara SVG y audita código real antes de elegir
              un modelo.
            </p>
            <div className="hero-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onOpenBenchmark(featured.id, 'curtain')}
              >
                <IconSplit size={15} />
                Comparar Nueva York 3D
              </button>
              <button type="button" className="btn btn-secondary" onClick={onOpenModels}>
                Ver perfil de los {MODELS.length} modelos
                <IconArrowRight size={14} />
              </button>
            </div>
          </div>

          <div className="hero-telemetry" aria-label="Resumen cuantitativo del laboratorio">
            <div className="telemetry-cell">
              <span className="telemetry-value">{String(BENCHMARKS.length).padStart(2, '0')}</span>
              <span className="telemetry-label">Pruebas documentadas</span>
            </div>
            <div className="telemetry-cell">
              <span className="telemetry-value">{String(MODELS.length).padStart(2, '0')}</span>
              <span className="telemetry-label">Modelos evaluados</span>
            </div>
            <div className="telemetry-cell">
              <span className="telemetry-value">{CATALOG_STATS.artifactCount}</span>
              <span className="telemetry-label">Artefactos verificados</span>
            </div>
            <div className="telemetry-cell">
              <span className="telemetry-value">12.0 s</span>
              <span className="telemetry-label">Loops 3D bit-exactos</span>
            </div>
          </div>
        </div>

        <div className="hero-stage" aria-label="Duelo destacado: Nueva York 3D Voxel">
          <div className="stage-header">
            <div className="stage-title-group">
              <span className="pill pill-accent">{featured.code}</span>
              <strong style={{ fontSize: '0.92rem' }}>{featured.title}</strong>
              <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>
                1080×1080 · 30 fps · loop sincronizado
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {hasZcode && hasBase && (
                <div className="segmented" role="group" aria-label="Alternar entorno del escaparate">
                  <button
                    type="button"
                    className={`seg-btn ${stageMode === 'zcode-plugins' ? 'is-active' : ''}`}
                    onClick={() => setStageMode('zcode-plugins')}
                  >
                    ZCode Plugins
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${stageMode === 'base' ? 'is-active' : ''}`}
                    onClick={() => setStageMode('base')}
                  >
                    Base
                  </button>
                </div>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={togglePlayback}
                aria-label={playing ? 'Pausar videos sincronizados' : 'Reproducir videos sincronizados'}
              >
                {playing ? <IconPause size={13} /> : <IconPlay size={13} />}
                {playing ? 'Pausar' : 'Reproducir'}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onOpenBenchmark(featured.id)}
              >
                Inspeccionar los {featured.submissions.length}
                <IconArrowRight size={13} />
              </button>
            </div>
          </div>

          <div className="stage-trio">
            {visibleSubs.map((sub, idx) => {
              const model = MODELS_BY_ID[sub.modelId];
              return (
                <div key={sub.modelId} className="stage-tile">
                  <div className="stage-media">
                    {sub.videoSrc && (
                      <video
                        ref={(el) => {
                          videoRefs.current[idx] = el;
                        }}
                        src={assetUrl(sub.videoSrc)}
                        poster={sub.stills?.[0] ? assetUrl(sub.stills[0].src) : undefined}
                        muted
                        loop
                        playsInline
                        preload="metadata"
                        onTimeUpdate={
                          idx === 0
                            ? (e) => setCurrentTime(e.currentTarget.currentTime)
                            : undefined
                        }
                      />
                    )}
                    <div className="stage-overlay-badge">
                      <span className="model-dot" style={{ background: model?.accentDot || '#fff' }} />
                      {sub.label}
                    </div>
                    <div className="stage-overlay-time">{currentTime.toFixed(1)} s</div>
                  </div>

                  <div className="stage-meta">
                    <span className="stage-meta-sub">{sub.subtitle}</span>
                    <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--fg)', flexShrink: 0 }}>
                      {sub.metrics.buildTime}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
