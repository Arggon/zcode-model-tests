import React, { useEffect, useRef, useState } from 'react';
import { MODELS_BY_ID } from '../data/models';
import type { Submission } from '../data/types';
import { assetUrl, repoBlobUrl } from '../utils/paths';
import { IconCube, IconExternal, IconPause, IconPlay } from './Icons';

interface SyncVideoCompareProps {
  submissions: Submission[];
  onLaunchLive: (title: string, htmlSrc: string, repoPath: string) => void;
}

const SPEEDS = [0.25, 0.5, 1];
const KEYFRAMES = [0, 3, 6, 9];

export const SyncVideoCompare: React.FC<SyncVideoCompareProps> = ({
  submissions,
  onLaunchLive,
}) => {
  const videoSubs = submissions.filter((s) => Boolean(s.videoSrc));
  const zcodeSubs = videoSubs.filter((s) => s.mode === 'zcode-plugins');
  const baseSubs = videoSubs.filter((s) => s.mode === 'base');
  const hasBothModes = zcodeSubs.length > 0 && baseSubs.length > 0;

  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    hasBothModes ? zcodeSubs.map((s) => s.modelId) : videoSubs.map((s) => s.modelId)
  );
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(12);
  const refs = useRef<Record<string, HTMLVideoElement | null>>({});

  const visibleSubs = videoSubs.filter((s) => selectedIds.includes(s.modelId));

  const isPresetActive = (ids: string[]) =>
    ids.length === selectedIds.length && ids.every((id) => selectedIds.includes(id));

  useEffect(() => {
    visibleSubs.forEach((s) => {
      const v = refs.current[s.modelId];
      if (!v) return;
      v.playbackRate = speed;
      if (playing) {
        v.play().catch(() => {});
      } else {
        v.pause();
      }
    });
  }, [playing, speed, selectedIds]);

  const seekAll = (targetSec: number) => {
    setCurrentTime(targetSec);
    visibleSubs.forEach((s) => {
      const v = refs.current[s.modelId];
      if (v) v.currentTime = targetSec;
    });
  };

  const togglePlay = () => {
    const next = !playing;
    if (next) {
      seekAll(currentTime);
    }
    setPlaying(next);
  };

  const toggleModel = (modelId: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(modelId)) {
        if (prev.length <= 1) return prev;
        return prev.filter((id) => id !== modelId);
      }
      return [...prev, modelId];
    });
  };

  return (
    <div className="sync-shell">
      <div className="sync-controls">
        <button type="button" className="btn btn-primary btn-sm" onClick={togglePlay}>
          {playing ? <IconPause size={13} /> : <IconPlay size={13} />}
          {playing ? 'Pausar todos' : 'Reproducir todos'}
        </button>

        <div className="scrubber-wrap">
          <span className="mono" style={{ fontSize: '0.76rem', minWidth: 44 }}>
            {currentTime.toFixed(2)}s
          </span>
          <input
            className="scrubber"
            type="range"
            min={0}
            max={duration}
            step={0.05}
            value={currentTime}
            aria-label="Posición temporal sincronizada en segundos"
            onChange={(e) => seekAll(Number(e.target.value))}
          />
          <span className="mono" style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>
            {duration.toFixed(1)}s
          </span>
        </div>

        <div className="segmented" role="group" aria-label="Saltar a fotograma clave">
          {KEYFRAMES.map((kf) => (
            <button
              key={kf}
              type="button"
              className={`seg-btn ${Math.abs(currentTime - kf) < 0.25 ? 'is-active' : ''}`}
              onClick={() => seekAll(kf)}
            >
              {kf}s
            </button>
          ))}
        </div>

        <div className="segmented" role="group" aria-label="Velocidad de reproducción">
          {SPEEDS.map((sp) => (
            <button
              key={sp}
              type="button"
              className={`seg-btn ${speed === sp ? 'is-active' : ''}`}
              onClick={() => setSpeed(sp)}
            >
              {sp}×
            </button>
          ))}
        </div>

        {hasBothModes && (
          <div className="segmented" role="group" aria-label="Preset rápido de entorno">
            <button
              type="button"
              className={`seg-btn ${isPresetActive(zcodeSubs.map((s) => s.modelId)) ? 'is-active' : ''}`}
              onClick={() => setSelectedIds(zcodeSubs.map((s) => s.modelId))}
            >
              ZCode Plugins ({zcodeSubs.length})
            </button>
            <button
              type="button"
              className={`seg-btn ${isPresetActive(baseSubs.map((s) => s.modelId)) ? 'is-active' : ''}`}
              onClick={() => setSelectedIds(baseSubs.map((s) => s.modelId))}
            >
              Base ({baseSubs.length})
            </button>
            <button
              type="button"
              className={`seg-btn ${isPresetActive(videoSubs.map((s) => s.modelId)) ? 'is-active' : ''}`}
              onClick={() => setSelectedIds(videoSubs.map((s) => s.modelId))}
            >
              Todos ({videoSubs.length})
            </button>
          </div>
        )}

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {videoSubs.map((sub) => {
            const active = selectedIds.includes(sub.modelId);
            const m = MODELS_BY_ID[sub.modelId];
            return (
              <button
                key={sub.modelId}
                type="button"
                className={`filter-chip ${active ? 'is-active' : ''}`}
                style={{ height: 28, fontSize: '0.74rem' }}
                onClick={() => toggleModel(sub.modelId)}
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
      </div>

      <div className={`sync-grid ${visibleSubs.length === 2 ? 'is-two' : ''}`}>
        {visibleSubs.map((sub, idx) => {
          const m = MODELS_BY_ID[sub.modelId];
          return (
            <div key={sub.modelId} className="sync-col">
              <div className="sync-col-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="model-dot" style={{ background: m?.accentDot || 'var(--accent)' }} />
                  <strong style={{ fontSize: '0.9rem' }}>{sub.label}</strong>
                </div>
                <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>
                  {sub.metrics.supersampling || sub.deliverableSize}
                </span>
              </div>

              <div className="sync-col-video">
                {sub.videoSrc && (
                  <video
                    ref={(el) => {
                      refs.current[sub.modelId] = el;
                    }}
                    src={assetUrl(sub.videoSrc)}
                    poster={sub.stills?.[0] ? assetUrl(sub.stills[0].src) : undefined}
                    muted
                    loop
                    playsInline
                    preload="metadata"
                    onLoadedMetadata={
                      idx === 0
                        ? (e) => {
                            if (Number.isFinite(e.currentTarget.duration)) {
                              setDuration(e.currentTarget.duration);
                            }
                          }
                        : undefined
                    }
                    onTimeUpdate={
                      idx === 0
                        ? (e) => setCurrentTime(e.currentTarget.currentTime)
                        : undefined
                    }
                  />
                )}
              </div>

              <div className="sync-col-foot">
                <p style={{ fontSize: '0.8rem' }}>{sub.subtitle}</p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                  {sub.liveHtmlSrc && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() =>
                        onLaunchLive(
                          `Escena 3D WebGL en vivo — ${sub.label}`,
                          sub.liveHtmlSrc!,
                          sub.repoPath
                        )
                      }
                    >
                      <IconCube size={14} />
                      Abrir 3D en vivo
                    </button>
                  )}
                  <a
                    href={repoBlobUrl(sub.repoPath)}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-secondary btn-sm"
                  >
                    Código
                    <IconExternal size={13} />
                  </a>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
