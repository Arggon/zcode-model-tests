---
description: Ejecuta un prompt de la biblioteca en las carpetas -ZCODE que aún no lo tienen, lanzando una sesión de ZCode por modelo con su modelo correcto, y verifica la ingesta en el sitio
argument-hint: <prompt-o-benchmarkId> [modelos...] [force] [commit]
allowed-tools: Read, Edit, Bash, TodoWrite, ListProjects, ListModels, ListSessions, CreateSession, RenameSession, WaitSessions, ReadSession, OpenSession, SendToSession
---

# `/test:run` — correr un benchmark en los modelos `-ZCODE`

**Argumentos recibidos:** `$ARGUMENTS`

- `$1`: nombre del prompt en `prompts/` (carpeta) o su `benchmarkId`. Obligatorio.
- Resto: nombres de carpetas de modelo (p. ej. `GLM-5.3-Flash-ZCODE`) para limitar los objetivos, y las palabras clave `force` (relanzar aunque ya exista la entrega) y `commit` (hacer commit al final si la verificación pasa). Sin nombres de modelo, el objetivo es **todas** las carpetas `-ZCODE` que aún no tienen el benchmark.

Sos el orquestador: no resolvés el brief, hacés que cada modelo lo resuelva en su propia sesión de ZCode. Seguí los pasos en orden y marcálos con `TodoWrite`.

## 1. Resolver el prompt

1. Leé `prompts/<$1>/PROMPT.md`. Si `$1` no es una carpeta de `prompts/`, buscá con grep la línea `"benchmarkId": "<$1>"` en `prompts/*/PROMPT.md` y usá ese archivo. Si no existe, pará y decílo.
2. Del archivo extraé la carpeta de entrega (línea «Work only inside `<nombre>-zcode/`») y el `benchmarkId`. El contenido completo del archivo es el prompt que se envía, **tal cual, sin retoques**.

## 2. Determinar los objetivos

1. `ListProjects`: quedate con los proyectos cuyo `workspacePath` sea `<raíz del repo>/ZAI/<Modelo>-ZCODE`. Si una carpeta `-ZCODE` no aparece como proyecto, el usuario tiene que abrirla una vez como proyecto en ZCode; informalo y seguí con el resto.
2. Si se pasaron nombres de modelo, filtrá solo esos y validá que existan.
3. Modelo de cada objetivo: `account:zai-individual-coding-plan/<Modelo>` (la carpeta sin `-ZCODE`). Confirmá con `ListModels` que ese id existe; si el usuario indicó otra cuenta en la conversación, usá esa. Sin sufijo de nivel: `CreateSession` usa el nivel más alto del modelo.
4. Saltá los objetivos que ya tengan `ZAI/<Modelo>-ZCODE/<entrega>/benchmark.json` con ese `benchmarkId`, salvo `force`. Con `force`, antes de lanzar renombrá esa carpeta a `<entrega>-previa-<AAAAMMDD-HHMM>`; no la borres.
5. Reinvocación (reanudar): si en el proyecto ya existe una sesión titulada `[test] <benchmarkId>`, no crees otra. Si está ejecutando, esperala (paso 4); si terminó y su entrega verifica, saltala; si terminó y la entrega falla, reportalo.

Mostrá la tabla de objetivos (modelo · proyecto · carpeta) antes de lanzar. Si algo es ambiguo (prompt no encontrado, modelo inexistente, objetivos que no son `-ZCODE`), preguntá antes de seguir. En el caso estándar lanzá sin pedir confirmación: invocar el comando es la autorización.

## 3. Lanzar (en paralelo)

Para cada objetivo, en la misma tanda de llamadas:
- `CreateSession` con `project` (tal cual lo devolvió `ListProjects`), `model` (el id del paso 2.3) y `prompt` = el contenido completo del `PROMPT.md`. Nada más: ni saludos ni instrucciones adicionales.
- `RenameSession` de esa sesión a `[test] <benchmarkId>`.

Anotá los `operation` que devuelve cada `CreateSession` (sessionId + commandId): los necesitás para esperar.

## 4. Esperar

- `WaitSessions` con todas las operaciones pendientes, `mode: "all"` y `timeoutMs: 300000`. Si vuelve el timeout con operaciones pendientes, volvé a llamar. No hagas otra cosa mientras esperas.
- Si una operación vuelve `needs_attention`, la sesión hija está esperando una aprobación: avisá al usuario qué sesión lo necesita y abrila con `OpenSession`. En modo de permisos con aprobación, la sesión vuelve a pedir aprobación en cada acción que requiere permiso: sugerile pasar la sesión a modo automático. Seguí esperando en rondas de 5 minutos mientras el usuario aprueba o mientras otras sesiones avancen; si después de tres rondas todas siguen bloqueadas sin moverse, **cortá acá**: el usuario las aprueba y reinvoca `/test:run <benchmarkId>`, que retoma por el paso 2.5 sin duplicar sesiones.
- Si una operación falla o la sesión termina con error, reportalo con el mensaje; no relances por tu cuenta.

## 5. Verificar

1. `cd site && npm run verify-run -- <benchmarkId> <carpetas de modelo lanzadas, separadas por espacio>`.
2. `cd site && npm run check`.
3. Si `verify-run` marca errores mecánicos (JSON roto, `benchmarkId` equivocado), corregilos con `Edit`: solo metadatos, nunca entregables ni prosa. Si el problema es de fondo (falta un entregable, `PROMPT.md` no es literal, `metrics` incompletas), pedileselo a la sesión hija con `SendToSession` (un mensaje corto y concreto), esperá con `WaitSessions` y volvé a verificar. Una sola ronda de corrección; si sigue mal, reportá.

## 6. Reportar (y opcionalmente commitear)

Tabla por modelo: carpeta · archivos entregados · verificación del artefacto · `buildTime` · `pluginsUsed` · resultado de `verify-run`. Al final, el estado de `npm run check` y el comando para commitear.

No hagas `git add` ni `git commit` salvo que esté la palabra clave `commit` **y** la verificación haya pasado. En ese caso: creá la rama `feat/<benchmarkId>-zcode` desde la rama actual y hacé dos commits con la skill `git-commit` (uno con la automatización si hubo cambios en `.agents/` o `site/scripts/`, otro con las entregas, `prompts/` y el catálogo regenerado), usando el email noreply de GitHub. Nunca hagas `push`.

## Reglas de integridad (no negociables)

- Cada corrida es una **sesión nueva** en el proyecto de su modelo (`ZAI/<Modelo>-ZCODE/`), con ese modelo desde el primer mensaje. Nunca envíes el prompt a una sesión existente que haya corrido con otro modelo: el run no sería atribuible.
- El prompt se envía literal. No agregues instrucciones propias.
- El orquestador no produce ni retoca entregables.
