# Platos guardados: registrar una comida entera de una vez
Rama `feat/platos` (apilada sobre `feat/composicion` 21ed275, sin publicar: las dos cambian el respaldo). Área Comidas. Un plato guardado agrupa alimentos del catálogo con sus gramos; se registra entero en un momento del día y se reutiliza.
Ruteo de modelo: caso 5 (Opus de punta a punta), aprobado por Luca (L3). Runner: `npm test` (jest), `npm run lint`, `npm run build`, `npm run e2e`, `npm run e2e:pwa`, `npm run e2e:visual` (Docker); `npm run android:apk` con JDK 21 para el teléfono.

## Specs
- S1: "quiero poder agregar una "comida" por ejemplo X cantidad de fideos y X cantidad de pollo, quiero poder agergar directamente un plato de comdia sin tener que poner uno por uno, X de fideo y X de pollo, quiero agregar una comida entero y poder guardar por si en algun otro momento como lo mismo entonces ya la selecciono y listo"
- S2: "Dale así" — aprobación de la propuesta de L2:
  - S2.1 Armar un plato: nombre + alimentos del catálogo con sus gramos; muestra el total de kcal y macros. Crear, editar y borrar platos.
  - S2.2 Registrarlo: en Agregar comida se elige el plato y el momento y se carga entero; antes de guardar se puede ajustar ×½, ×1,5 (factor) o los gramos de cada ingrediente.
  - S2.3 Guardar como plato lo que se cargó ingrediente por ingrediente.
  - S2.4 Cada ingrediente sigue siendo su propio registro, agrupado bajo el nombre del plato en el día; totales, "Faltan" y respaldos funcionan igual; editar o borrar el plato no cambia los días ya registrados.
  - S2.5 Tabla nueva en la base y respaldo v9 que sigue restaurando los anteriores.

## Tasks
- [x] T1 (S2.1, S2.4, S2.5) Datos: plato guardado (nombre único sin distinguir mayúsculas, ingredientes con alimento y gramos) con validación, repositorio y casos de uso (listar, guardar, borrar); los registros de comida ganan un grupo opcional (id del registro del plato + nombre copiado) sin tocar los existentes; Dexie nueva versión y respaldo v9 que restaura v1-v8, rechaza filas inválidas antes de escribir y guarda solo campos conocidos. Ruta: gentle-ai-worker. Risk: item 1 (formato persistido y respaldo). Hecho: `SavedPlate` (nombre único por `nameKey`, 1-30 ítems sin alimento repetido, gramos > 0 y ≤ `MAX_MEAL_GRAMS`), casos de uso list/get/save/delete ("Ya tenés un plato con ese nombre."), `plate?: { groupId, name }` opcional en `MealEntry` (edición lo conserva), Dexie v11 `savedPlates` y respaldo v9 (v1-v8 con la tabla vacía; platos y grupos inválidos rechazados en `parseBackup` antes de escribir; reconstrucción campo por campo). Verificado por quien escribió: RED→GREEN, `npm test` 3005/3005, lint, `tsc` app y spec. Padre: jest acotado 777/777. Revisión nativa `review-b7f2df65b2e06336` (alto) aprobada y acuse consumido; un bloqueante refutado (validar `plate` en respaldos viejos) y un aviso de carrera en el nombre repetido que se maneja en T2 (D2). Commit: 2597802.
- [ ] T2 (S2.2, S2.3, S2.4) Dominio: totales del plato; registrar un plato (factor o gramos por ingrediente) como N registros con la copia nutricional de cada alimento y el mismo grupo, en una sola escritura; guardar un grupo de registros como plato. Ruta: gentle-ai-worker. Risk: pendiente. Commit: —
- [ ] T3 (S1, S2.1-S2.4) UI: Mis platos (lista, crear, editar, borrar), elegir plato en Agregar comida con factor/gramos, registros agrupados por plato en el día y "Guardar como plato"; Atrás jerárquico; e2e. Ruta: gentle-ai-worker. Risk: pendiente. Commit: —
- [ ] T4 (S1-S2) Cierre: jest, lint, tsc, build, e2e, PWA, visual y prueba en el teléfono. Ruta: padre. Commit: —

## Log
- L1 (Luca): ver S1 (texto original completo).
- L2 (propuesta mía): Platos guardados en Comidas; armar con nombre y alimentos+gramos con total; registrar entero eligiendo momento con ajuste ×½/×1,5 o gramos por ingrediente; guardar como plato desde una comida cargada por ingredientes; por dentro cada ingrediente es su registro agrupado bajo el plato (totales, "Faltan" y respaldos iguales; días pasados no cambian); tabla nueva + respaldo v9 (riesgo alto, con revisión). Avisos: crudo vs cocido debe coincidir con el alimento del catálogo; el catálogo de Luca está vacío. Apilada sobre `feat/composicion` porque las dos cambian el respaldo.
- L3 (Luca): "Dale así" — aprueba L2 y el ruteo caso 5.
- D2 (aviso de la revisión de T1): "The duplicate-name check is a read (findByNameKey) followed by a separate write (save). Two concurrent saves with the same name can both pass the check. The unique nameKey index then rejects the second write with a raw Dexie constraint error instead of DuplicateSavedPlateError" — T2 traduce ese error del índice al mismo mensaje.
- D1 (decisión mía): T1 → T2 → T3 en secuencia (T2 usa los tipos de T1; T3 usa ambos). Datos de prueba siempre sintéticos (repo público, ver `odd/tasks/composicion.md` D3).
