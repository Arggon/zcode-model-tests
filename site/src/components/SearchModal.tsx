import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BENCHMARKS } from '../data/benchmarks';
import { MODELS } from '../data/models';
import { IconArrowRight, IconClose, IconSearch } from './Icons';

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
  onSelectBenchmark: (benchmarkId: string) => void;
  onSelectModel: (modelId: string) => void;
}

export const SearchModal: React.FC<SearchModalProps> = ({
  open,
  onClose,
  onSelectBenchmark,
  onSelectModel,
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const t = setTimeout(() => inputRef.current?.focus(), 20);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  const q = query.trim().toLowerCase();

  const matchedBenchmarks = useMemo(
    () =>
      BENCHMARKS.filter(
        (b) =>
          !q ||
          b.title.toLowerCase().includes(q) ||
          b.code.toLowerCase().includes(q) ||
          b.categoryLabel.toLowerCase().includes(q) ||
          b.summary.toLowerCase().includes(q)
      ),
    [q]
  );

  const matchedModels = useMemo(
    () =>
      MODELS.filter(
        (m) =>
          !q ||
          m.name.toLowerCase().includes(q) ||
          m.provider.toLowerCase().includes(q) ||
          m.family.toLowerCase().includes(q) ||
          m.summary.toLowerCase().includes(q)
      ),
    [q]
  );

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Búsqueda rápida del laboratorio"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-window is-compact">
        <div className="search-input-wrap">
          <IconSearch size={16} />
          <input
            ref={inputRef}
            className="search-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar pruebas (Nueva York, Pelícano, Aurora, CodeLens) o modelos (GLM-5.4…)"
            aria-label="Buscar pruebas o modelos"
          />
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar búsqueda">
            <IconClose size={15} />
          </button>
        </div>

        <div className="search-results">
          {matchedBenchmarks.length > 0 && (
            <>
              <div className="eyebrow" style={{ padding: '6px 12px 4px' }}>
                Pruebas ({matchedBenchmarks.length})
              </div>
              {matchedBenchmarks.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  className="search-item"
                  onClick={() => {
                    onSelectBenchmark(b.id);
                    onClose();
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                      <span className="mono" style={{ color: 'var(--accent)', marginRight: 8 }}>
                        {b.code}
                      </span>
                      {b.title}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                      {b.categoryLabel} · {b.submissions.length}{' '}
                      {b.submissions.length === 1 ? 'entrega' : 'modelos comparados'}
                    </div>
                  </div>
                  <IconArrowRight size={14} />
                </button>
              ))}
            </>
          )}

          {matchedModels.length > 0 && (
            <>
              <div className="eyebrow" style={{ padding: '10px 12px 4px' }}>
                Modelos ({matchedModels.length})
              </div>
              {matchedModels.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className="search-item"
                  onClick={() => {
                    onSelectModel(m.id);
                    onClose();
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span className="model-dot" style={{ background: m.accentDot }} />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{m.name}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                        {m.provider} · {m.tier}
                      </div>
                    </div>
                  </div>
                  <IconArrowRight size={14} />
                </button>
              ))}
            </>
          )}

          {matchedBenchmarks.length === 0 && matchedModels.length === 0 && (
            <div style={{ padding: '24px 12px', textAlign: 'center', color: 'var(--muted)' }}>
              Sin resultados para «{query}».
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
