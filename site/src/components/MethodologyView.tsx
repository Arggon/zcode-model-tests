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
            <h2>Cómo se estructuran y publican las pruebas</h2>
            <p style={{ maxWidth: '66ch' }}>
              Todas las entregas se conservan intactas en sus carpetas originales dentro del
              repositorio público. El sitio web nunca duplica binarios en Git: sincroniza los
              artefactos automáticamente durante el build y despliega en GitHub Pages.
            </p>
          </div>
          <a href={REPO_URL} target="_blank" rel="noreferrer" className="btn btn-secondary">
            Abrir repositorio en GitHub
            <IconExternal size={14} />
          </a>
        </div>

        <div className="two-col-info" style={{ marginTop: 0 }}>
          <div className="info-panel">
            <span className="eyebrow">PRINCIPIOS DE EVALUACIÓN</span>
            <ul className="bullet-list">
              <li>
                <strong>Fuente única de verdad:</strong> cada video, captura PNG, archivo SVG,
                escena HTML y documento NOTES.md proviene directamente de la carpeta generada por el
                modelo.
              </li>
              <li>
                <strong>Cero métricas inventadas:</strong> todos los tiempos de build, tamaños,
                resoluciones y verificaciones SHA-256 se extraen de los registros reales y pruebas
                ejecutadas.
              </li>
              <li>
                <strong>Transparencia sobre prompts:</strong> cuando un prompt original no está
                archivado todavía, se marca explícitamente como «Pendiente de prompt exacto» hasta
                ser completado.
              </li>
              <li>
                <strong>Ejecución verificable:</strong> las escenas HTML/3D pueden abrirse en vivo
                en sandbox aislado y las aplicaciones con servidor (como CodeLens Live) incluyen
                capturas reales y su código fuente inspeccionable.
              </li>
            </ul>
          </div>

          <div className="info-panel">
            <span className="eyebrow">AÑADIR UNA NUEVA PRUEBA EN 3 PASOS</span>
            <ul className="bullet-list">
              <li>
                <strong>1. Guarda la entrega:</strong> coloca los artefactos de la prueba en su
                carpeta de proveedor/modelo (por ejemplo{' '}
                <span className="mono">Proveedor/Modelo/mi-prueba/</span>) incluyendo un archivo{' '}
                <span className="mono">PROMPT.md</span> o <span className="mono">NOTES.md</span>.
              </li>
              <li>
                <strong>2. Registra rutas y metadata:</strong> añade los archivos a{' '}
                <span className="mono">site/scripts/sync-artifacts.mjs</span> y la ficha en{' '}
                <span className="mono">site/src/data/benchmarks.ts</span> (y el modelo en{' '}
                <span className="mono">models.ts</span> si es nuevo).
              </li>
              <li>
                <strong>3. Verifica y sube:</strong> ejecuta{' '}
                <span className="mono">cd site &amp;&amp; npm run check</span> y haz{' '}
                <span className="mono">git push</span> a <span className="mono">main</span>. GitHub
                Actions compila y publica automáticamente en GitHub Pages.
              </li>
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
};
