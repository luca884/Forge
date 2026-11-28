# Peso y cuerpo: carga manual en la pantalla Salud
Rama `feat/peso-cuerpo`, desde `main` (31d8623). Tercera área del hub personal, se suma a Cuerpo/Salud (salud-health-connect). Ruteo de modelo: caso 5 (aprobado por Luca) (grande con un ítem de alto riesgo: formato persistido), Opus de punta a punta, inline salvo que un disparador lo cambie. El proyecto no tiene bloque `## ODD`: runner `npm test` (jest), `npm run lint`, `npm run build`, `npm run e2e`, `npm run e2e:visual`.

## Specs
- S1: "Peso y cuerpo (carga manual)" — se carga a mano en Cuerpo/Salud; GloryFit no escribe peso en Health Connect (salud-health-connect D3).
- S2: qué se registra: "Solo peso, Medidas con cinta"; medidas: "Cintura, cadera, pecho, brazo, muslo y gemelo", "siempre en cm, y todas opcionales en cada registro".
- S3: "Uno por día (el último pisa)" — "Tendencia limpia; si cargás dos veces, el segundo reemplaza al primero".
- S4: "La preferida del perfil" — "Se guarda en kg y se muestra en kg o lb según el perfil, como ya pasa en el entrenamiento".

## Tasks
- [x] T1 (S2, S3) Dominio y datos: entidad de registro corporal (clave = día local AAAA-MM-DD, peso en kg y 6 medidas en cm, todas opcionales, al menos una), tabla Dexie nueva (versión 6, solo aditiva), repositorio, casos de uso (guardar pisando el día, borrar, listar por rango) y backup v4 (`BACKUP_TABLES`, `TABLE_ADDED_IN`, `DATE_FIELDS`; sigue restaurando v1-v3). Ruta: inline. Risk: item 1 (formato persistido). Verificado: RED observado (3 suites sin módulo + base, respaldo y perfil), jest 2162/2162, `ng lint` ok, `tsc -p tsconfig.app.json` ok. Commit: ver L5.
- [ ] T2 (S1, S2, S3, S4) Formulario de carga y edición: peso en la unidad del perfil (convertido a kg al guardar), medidas en cm, fecha (hoy por defecto), borrar. Ruta: inline. Risk: none.
- [ ] T3 (S1, S4) Pantalla Salud: tarjeta Cuerpo con el último registro, tendencia de peso y medidas con el gráfico existente, acceso a cargar y editar. Ruta: inline. Risk: none.
- [ ] T4 Cierre: e2e (journey nuevo), capturas visuales, lint, tsc, jest, build. Ruta: inline. Risk: none.

## Log
- L1 (Luca, original): "continuamos con forge"
- L2 (Luca, elección): "Peso y cuerpo (carga manual)"
- L3 (Luca, elecciones): "Solo peso, Medidas con cinta"; "Uno por día (el último pisa)"; "La preferida del perfil"
- L4 (Luca, elección): "Cintura, cadera, pecho, brazo, muslo y gemelo"
- D1 (hallazgo de la exploración): no existe peso corporal en el tiempo; sí existen `preferredUnit` kg/lb en el perfil (`user-preferences.service.ts` `unit()`), `weight-unit.ts`, el gráfico `trend-geometry.ts` de Salud y el patrón de formulario de `exercise-form.page.ts`. Dexie está en v5 y el backup en v3 (`healthDaily` agregado en 3).
- D2 (decisión, mía, T1): tabla `bodyEntries` (clave `id` = día, sin índices); límites de cordura: peso > 0 y ≤ 500 kg, cada medida > 0 y ≤ 300 cm; `updatedAt` en milisegundos. Al editar con cambio de fecha, `SaveBodyEntryUseCase` guarda el día nuevo y recién después borra el viejo (una falla no pierde el registro; si el día nuevo ya tenía registro, lo pisa, S3).
- L5 (T1): J25.3 (e2e) ahora espera respaldo versión 4. `tsc -p tsconfig.spec.json` tiene 154 errores previos de modo estricto en specs (mismo patrón que ya existía); no es un chequeo del proyecto.
