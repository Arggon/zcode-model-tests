import React, { useEffect } from 'react';
import { assetUrl, repoBlobUrl } from '../utils/paths';
import { IconClose, IconExternal } from './Icons';

interface LiveSandboxModalProps {
  item: {
    title: string;
    htmlSrc: string;
    repoPath: string;
  } | null;
  onClose: () => void;
}

export const LiveSandboxModal: React.FC<LiveSandboxModalProps> = ({ item, onClose }) => {
  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, onClose]);

  if (!item) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-window">
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="pill pill-accent">SANDBOX EN VIVO</span>
            <strong style={{ fontSize: '0.92rem' }}>{item.title}</strong>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <a
              href={assetUrl(item.htmlSrc)}
              target="_blank"
              rel="noreferrer"
              className="btn btn-secondary btn-sm"
            >
              Abrir pestaña
              <IconExternal size={13} />
            </a>
            <a
              href={repoBlobUrl(item.repoPath)}
              target="_blank"
              rel="noreferrer"
              className="btn btn-secondary btn-sm"
            >
              GitHub
              <IconExternal size={13} />
            </a>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Cerrar sandbox">
              <IconClose size={16} />
            </button>
          </div>
        </div>

        <div className="modal-body">
          <iframe
            title={item.title}
            src={assetUrl(item.htmlSrc)}
            className="sandbox-iframe"
            style={{ height: '74vh' }}
            sandbox="allow-scripts allow-same-origin allow-downloads"
          />
        </div>
      </div>
    </div>
  );
};
