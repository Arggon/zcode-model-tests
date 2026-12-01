import React, { useState } from 'react';
import { MODELS_BY_ID } from '../data/models';
import type { Benchmark } from '../data/types';
import { IconCheck, IconCopy } from './Icons';

interface PromptCardProps {
  benchmark: Benchmark;
}

export const PromptCard: React.FC<PromptCardProps> = ({ benchmark }) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const isLong = benchmark.promptText.length > 520;
  const [expanded, setExpanded] = useState(!isLong);

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1800);
    } catch {
      // Fallback silencioso si el navegador bloquea clipboard
    }
  };

  const displayPrompt =
    !isLong || expanded
      ? benchmark.promptText
      : `${benchmark.promptText.slice(0, 480).trimEnd()}…`;

  return (
    <section className="prompt-panel" aria-label="Prompt y especificaciones de la prueba">
      <div className="prompt-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span className="eyebrow">PROMPT DE EVALUACIÓN</span>
          {benchmark.promptStatus === 'verified' ? (
            <span className="pill pill-success">Prompt exacto verificado</span>
          ) : (
            <span className="pill pill-warn">Pendiente de prompt exacto</span>
          )}
          {benchmark.followUpPrompts && benchmark.followUpPrompts.length > 0 && (
            <span className="pill">
              +{benchmark.followUpPrompts.length}{' '}
              {benchmark.followUpPrompts.length === 1 ? 'iteración' : 'iteraciones'}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {isLong && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded ? 'Contraer prompt' : 'Ver prompt completo'}
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => handleCopy('main', benchmark.promptText)}
          >
            {copiedKey === 'main' ? <IconCheck size={14} /> : <IconCopy size={14} />}
            {copiedKey === 'main' ? 'Copiado' : 'Copiar prompt'}
          </button>
        </div>
      </div>

      <pre className="prompt-body">{displayPrompt}</pre>

      {benchmark.followUpPrompts &&
        benchmark.followUpPrompts.map((fp) => {
          const model = MODELS_BY_ID[fp.modelId];
          return (
            <div key={fp.id} style={{ borderTop: '1px solid var(--border)' }}>
              <div className="prompt-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className="pill pill-accent">{fp.label}</span>
                  <span className="pill">
                    <span
                      className="model-dot"
                      style={{ background: model?.accentDot || 'var(--accent)' }}
                    />
                    {model?.name || fp.modelId}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => handleCopy(fp.id, fp.text)}
                >
                  {copiedKey === fp.id ? <IconCheck size={14} /> : <IconCopy size={14} />}
                  {copiedKey === fp.id ? 'Copiado' : 'Copiar follow-up'}
                </button>
              </div>
              <pre className="prompt-body">{fp.text}</pre>
              <div className="prompt-foot">
                <span>{fp.outcome}</span>
              </div>
            </div>
          );
        })}

      <div className="prompt-foot">
        <span>{benchmark.promptNote}</span>
        <span className="mono">{benchmark.harness}</span>
      </div>
    </section>
  );
};
