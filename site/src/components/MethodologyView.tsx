import React from 'react';
import { REPO_URL } from '../utils/paths';
import { IconExternal } from './Icons';

export const MethodologyView: React.FC = () => {
  return (
    <section className="section-block">
      <div className="container">
        <div className="section-head">
          <div className="section-head-copy">
            <span className="eyebrow">
              <span className="eyebrow-rule" />
              PROTOCOLO DEL LABORATORIO
            </span>
            <h2>Entornos Base vs. ZCode Plugins y detección automática</h2>
            <p style={{ maxWidth: '68ch' }}>
              Cada modelo se evalúa en dos carpetas: sin plugins (<span className="mono">GLM-5.4</span>)
              y con el ecosistema completo de plugins de ZCode (<span className="mono">GLM-5.4-ZCODE</span>).
              El sitio escanea automáticamente las carpetas en cada compilación — sin editar código
              manualmente — y despliega directo a GitHub Pages.
            </p>
          </div>
          <a href={REPO_URL} target="_blank" rel="noreferrer" className="btn btn-secondary">
            Abrir repositorio en GitHub
            <IconExternal size={14} />
          </a>
        </div>

        <div className="two-col-info" style={{ marginTop: 0 }}>
          <div className="info-panel">
            <span className="eyebrow">AUTO-DESCUBRIMIENTO ZERO-CONFIG</span>
            <ul className="bullet-list">
              <li>
                <strong>Detección por carpetas:</strong> cualquier subcarpeta dentro de{' '}
                <span className="mono">&lt;Proveedor&gt;/&lt;Modelo&gt;/&lt;prueba&gt;/</span> es
                escaneada por <span className="mono">sync-artifacts.mjs</span>. Los directorios
                acabados en <span className="mono">-ZCODE</span> se etiquetan automáticamente como{' '}
                <strong>ZCode Plugins</strong>.
              </li>
              <li>
                <strong>Emparejamiento automático:</strong> si varios modelos comparten el mismo{' '}
                <span className="mono">benchmarkId</span> en su{' '}
                <span className="mono">benchmark.json</span> (o prefijo de carpeta), sus entregas se
                agrupan automáticamente lado a lado en el comparador.
              </li>
              <li>
                <strong>Soporte multimedia nativo:</strong> detecta automáticamente videos{' '}
                <span className="mono">.mp4/.webm</span>, escenas interactivas{' '}
                <span className="mono">.html</span>, <span className="mono">stills/</span>,{' '}
                <span className="mono">screenshots/</span>, <span className="mono">.svg</span>,
                audio, PDFs, modelos <span className="mono">.glb</span>,{' '}
                <span className="mono">PROMPT.md</span> y <span className="mono">NOTES.md</span>.
              </li>
            </ul>
          </div>

          <div className="info-panel">
            <span className="eyebrow">CONTRATO OPCIONAL benchmark.json</span>
            <pre className="code-block-pre" style={{ maxHeight: 300 }}>{`{
  "benchmarkId": "zcode-studio-showcase",
  "title": "Nombre de la prueba",
  "shortTitle": "Título corto",
  "category": "zcode-plugins",
  "viewerKind": "auto",
  "prompt": "Prompt exacto usado en ZCode",
  "pluginsUsed": ["design", "image-generation", "browser-use"],
  "buildTime": "18 min",
  "subtitle": "Resumen de 1 línea de esta entrega",
  "highlights": ["Punto clave 1", "Punto clave 2"],
  "metrics": { "assets": "4 img + 1 HTML", "consoleErrors": "0" }
}`}</pre>
          </div>
        </div>
      </div>
    </section>
  );
};
