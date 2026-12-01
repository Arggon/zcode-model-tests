# HungerGDemo · CodeLens Live

Demo interactiva que muestra un flujo completo de trabajo con código:

**analizar → corregir → verificar**

La aplicación carga un proyecto JavaScript, construye su grafo de dependencias, detecta problemas con reglas explicables, aplica correcciones seguras y ejecuta pruebas reales con el runner nativo de Node.js.

## Inicio rápido

Requisitos: Node.js 20 o superior.

```bash
npm start
```

Abre:

```text
http://127.0.0.1:4173
```

No hay dependencias externas que instalar.

## Qué puedes hacer

- Ejecutar la demo guiada con el botón **Ejecutar demo**.
- Cargar archivos locales desde **Cargar proyecto**.
- Explorar los archivos y su código contextual.
- Filtrar hallazgos por severidad.
- Aplicar una corrección individual o todas las correcciones disponibles.
- Ver un diff antes/después de cada cambio.
- Explorar el grafo de dependencias.
- Ejecutar pruebas `*.test.js` y `*.spec.js` sobre una copia temporal del proyecto.

## Proyecto de ejemplo

El proyecto incluido es un pequeño carrito de compra. Contiene siete hallazgos reales:

- Descuento sin validación.
- Resultado monetario sin redondear.
- `console.log` en producción.
- Uso de `var`.
- Comparaciones con `==`.
- Uso de `var` en otro módulo.
- Comentario `TODO` pendiente.

La suite inicial conserva dos pruebas correctas y falla cuatro. Después de aplicar las correcciones, las seis pruebas pasan y la salud del proyecto sube a 100/100.

## Reglas de análisis

- `discount-guard`: descuentos sin validación de rango y tipo.
- `money-rounding`: resultados monetarios sin redondeo.
- `console-log`: registros de depuración en producción.
- `prefer-let`: declaraciones `var`.
- `strict-equality`: comparaciones con coerción implícita.
- `remove-debugger`: sentencias `debugger`.
- `empty-catch`: errores silenciados.
- `todo-comment`: trabajo pendiente en comentarios.

Las correcciones automáticas son transformaciones deliberadas y acotadas. Los hallazgos que requieren criterio humano no se modifican de forma automática.

## Estructura

```text
HungerGDemo/
├── public/                  # Interfaz
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── shared/analyzer.mjs      # Motor de análisis y correcciones
├── samples/storefront/      # Proyecto de demostración
├── tests/                   # Pruebas del motor y de la API
├── server.mjs               # Servidor local y runner de pruebas
└── package.json
```

## Pruebas del proyecto

```bash
npm test
```

Las pruebas comprueban:

1. Detección de hallazgos.
2. Aplicación de correcciones.
3. Construcción del grafo.
4. Detección de bloques `catch` vacíos.
5. Ejecución real de la suite del proyecto de ejemplo antes y después de corregirla.

## Privacidad y alcance

- El análisis se ejecuta en el navegador.
- El servidor escucha únicamente en `127.0.0.1`.
- Las pruebas se ejecutan en una carpeta temporal y se eliminan al terminar.
- El runner admite JavaScript y JSON; TypeScript se puede analizar, pero no ejecutar con este runner.
- Esta demo utiliza reglas estáticas transparentes. No sustituye un análisis semántico completo ni la revisión humana.
