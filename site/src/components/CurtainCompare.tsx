import React, { useRef, useState } from 'react';
import type { Submission } from '../data/types';
import { assetUrl } from '../utils/paths';
import { IconSplit } from './Icons';

interface CurtainCompareProps {
  submissions?: Submission[];
  customPair?: {
    leftLabel: string;
    rightLabel: string;
    leftSrc: string;
    rightSrc: string;
    landscape?: boolean;
  };
}

export const CurtainCompare: React.FC<CurtainCompareProps> = ({
  submissions = [],
  customPair,
}) => {
  const stillSubs = submissions.filter((s) => s.stills && s.stills.length > 0);
  const defaultLeft =
    stillSubs.find((s) => s.modelId === 'glm-5-4-zcode')?.modelId ?? stillSubs[0]?.modelId ?? '';
  const defaultRight =
    stillSubs.find((s) => s.modelId === 'glm-5-4')?.modelId ??
    stillSubs[1]?.modelId ??
    stillSubs[0]?.modelId ??
    '';
  const [leftId, setLeftId] = useState(defaultLeft);
  const [rightId, setRightId] = useState(defaultRight);
  const [frameIdx, setFrameIdx] = useState(0);
  const [percent, setPercent] = useState(50);
  const stageRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const leftSub = stillSubs.find((s) => s.modelId === leftId) ?? stillSubs[0];
  const rightSub = stillSubs.find((s) => s.modelId === rightId) ?? stillSubs[1] ?? stillSubs[0];

  const leftSrc = customPair
    ? assetUrl(customPair.leftSrc)
    : leftSub?.stills?.[frameIdx]
      ? assetUrl(leftSub.stills[frameIdx].src)
      : '';
  const rightSrc = customPair
    ? assetUrl(customPair.rightSrc)
    : rightSub?.stills?.[frameIdx]
      ? assetUrl(rightSub.stills[frameIdx].src)
      : '';

  const leftLabel = customPair
    ? customPair.leftLabel
    : `${leftSub?.label ?? ''} · ${leftSub?.stills?.[frameIdx]?.label ?? ''}`;
  const rightLabel = customPair
    ? customPair.rightLabel
    : `${rightSub?.label ?? ''} · ${rightSub?.stills?.[frameIdx]?.label ?? ''}`;

  const updateFromClientX = (clientX: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = ((clientX - rect.left) / rect.width) * 100;
    setPercent(Math.max(2, Math.min(98, ratio)));
  };

  return (
    <div className="curtain-shell">
      <div className="curtain-toolbar">
        {!customPair ? (
          <>
            <div className="curtain-select-group">
              <span className="eyebrow">IZQUIERDA</span>
              <select
                className="select-control"
                aria-label="Modelo izquierdo"
                value={leftId}
                onChange={(e) => setLeftId(e.target.value)}
              >
                {stillSubs.map((s) => (
                  <option key={s.modelId} value={s.modelId}>
                    {s.label}
                  </option>
                ))}
              </select>

              <span className="eyebrow" style={{ marginLeft: 8 }}>
                DERECHA
              </span>
              <select
                className="select-control"
                aria-label="Modelo derecho"
                value={rightId}
                onChange={(e) => setRightId(e.target.value)}
              >
                {stillSubs.map((s) => (
                  <option key={s.modelId} value={s.modelId}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="segmented" role="group" aria-label="Instante de captura">
              {(leftSub?.stills ?? []).map((st, idx) => (
                <button
                  key={st.timeSec}
                  type="button"
                  className={`seg-btn ${frameIdx === idx ? 'is-active' : ''}`}
                  onClick={() => setFrameIdx(idx)}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="eyebrow">COMPARACIÓN ANTES / DESPUÉS</span>
            <span style={{ fontSize: '0.82rem', color: 'var(--fg-secondary)' }}>
              Arrastra el divisor o usa las flechas del teclado
            </span>
          </div>
        )}

        <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>
          Divisor {Math.round(percent)}%
        </span>
      </div>

      <div className="curtain-viewport-wrap">
        <div
          ref={stageRef}
          className={`curtain-stage ${customPair?.landscape ? 'is-landscape' : ''}`}
          role="slider"
          tabIndex={0}
          aria-label="Comparador deslizante entre ambos resultados"
          aria-valuemin={2}
          aria-valuemax={98}
          aria-valuenow={Math.round(percent)}
          onPointerDown={(e) => {
            draggingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            updateFromClientX(e.clientX);
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current) return;
            updateFromClientX(e.clientX);
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') setPercent((p) => Math.max(2, p - 4));
            if (e.key === 'ArrowRight') setPercent((p) => Math.min(98, p + 4));
          }}
        >
          {rightSrc && <img className="curtain-img" src={rightSrc} alt={rightLabel} />}

          <div
            className="curtain-top-wrap"
            style={{ clipPath: `inset(0 ${100 - percent}% 0 0)` }}
          >
            {leftSrc && <img className="curtain-img" src={leftSrc} alt={leftLabel} />}
          </div>

          <div className="curtain-label left">{leftLabel}</div>
          <div className="curtain-label right">{rightLabel}</div>

          <div className="curtain-divider" style={{ left: `${percent}%` }}>
            <div className="curtain-handle">
              <IconSplit size={16} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
