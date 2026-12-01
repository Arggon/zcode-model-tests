import React, { useState } from 'react';
import type { Benchmark } from '../data/types';
import { IconCheck, IconCopy } from './Icons';

interface PromptCardProps {
  benchmark: Benchmark;
}

export const PromptCard: React.FC<PromptCardProps> = ({ benchmark }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(benchmark.promptText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback silencioso si el navegador bloquea clipboard
    }
  };

  return (
    <section className="prompt-panel" aria-label="Prompt y especificaciones de la prueba">
      <div className="prompt-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span className="eyebrow">PROMPT DE EVALUACIÓN</span>
          {benchmark.promptStatus === 'verified' ? (
            <span className="pill pill-success">Prompt exacto</span>
          ) : (
            <span className="pill pill-warn">Pendiente de prompt exacto</span>
          )}
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopy}>
          {copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
          {copied ? 'Copiado' : 'Copiar prompt'}
        </button>
      </div>

      <pre className="prompt-body">{benchmark.promptText}</pre>

      <div className="prompt-foot">
        <span>{benchmark.promptNote}</span>
        <span className="mono">{benchmark.harness}</span>
      </div>
    </section>
  );
};
