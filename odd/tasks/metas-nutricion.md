# Metas de nutrición: perfil, cálculo y lo que falta en el día
Rama `feat/metas-nutricion` (sobre main 9ca57d8, sin publicar). Áreas: Perfil (datos nutricionales), Comidas (metas) e Inicio/Hoy. Capa 1 de 4 de la propuesta de dieta (L2); gasto adaptativo, "¿qué como ahora?" y plan de menús quedan fuera.
Ruteo de modelo: caso 5 (Opus de punta a punta), aprobado por Luca (L4). Runner: `npm test` (jest), `npm run lint`, `npm run build`, `npm run e2e`, `npm run e2e:visual` (Docker); `npm run android:apk` con JDK 21 para el teléfono.

## Specs
- S1: "vamos con la parte de hacer un dieta y saber que comer" — Forge ayuda a saber qué comer en el día a partir de metas diarias de kcal y macros.
- S2: "Perfil completo + metas calculadas" — el usuario carga sexo, fecha de nacimiento, altura (cm), nivel de actividad y objetivo; el peso sale del último registro de peso existente (no se vuelve a cargar; si no hay ninguno, se pide registrar uno). Forge calcula las metas diarias, que se pueden pisar a mano.
- S3: "Dale así" — aprobación de los valores de L3:
  - S3.1 Gasto en reposo con Mifflin-St Jeor: hombre `10·kg + 6,25·cm − 5·edad + 5`; mujer `10·kg + 6,25·cm − 5·edad − 161`.
  - S3.2 Mantenimiento = reposo × factor de actividad: sedentario 1,2 · ligero 1,375 · moderado 1,55 · alto 1,725 · muy alto 1,9.
  - S3.3 Objetivo: bajar 0,5 % o 1 % del peso por semana (déficit diario = kg × ritmo × 7700 / 7); mantener = mantenimiento; ganar = mantenimiento + 250 kcal.
  - S3.4 Proteína 1,8 g/kg por defecto, ajustable entre 1,6 y 2,2; grasa 25 % de las kcal; carbohidratos el resto (4/4/9 kcal por gramo).
  - S3.5 Cada meta (kcal, proteína, carbohidratos, grasa) se puede pisar a mano y la calculada queda visible como referencia.
  - S3.6 En Hoy y en Comidas se ve, por día: consumido / meta / lo que falta (o el exceso).
  - S3.7 Aviso visible de que es una estimación y no reemplaza a un profesional.

## Tasks
- [ ] T1 (S2, S3.5) Datos: ajustes nutricionales persistidos (sexo, nacimiento, altura, actividad, objetivo, ritmo, proteína por kg y metas pisadas a mano) en un registro propio de nutrición, con migración Dexie y respaldo nuevo que siga restaurando las versiones anteriores sin esos datos y rechace filas inválidas antes de escribir. Ruta: gentle-ai-worker. Risk: item 1 (formato persistido y respaldo). Commit: —
- [ ] T2 (S3.1-S3.5) Cálculo de metas: función de dominio pura que, con ajustes + peso + fecha, devuelve reposo, mantenimiento, metas calculadas y metas efectivas (las pisadas ganan); edad por fecha; errores claros si falta peso o dato. Ruta: gentle-ai-worker. Risk: none. Commit: —
- [ ] T3 (S2, S3.4, S3.5, S3.7) UI de ajustes: formulario "Metas" (desde Perfil y desde Comidas) para cargar los datos, ver las metas calculadas, pisarlas y volver a la calculada; sin peso registrado lleva a registrarlo. Ruta: gentle-ai-worker. Risk: pendiente. Commit: —
- [ ] T4 (S1, S3.6) Consumido / meta / falta en Hoy y en Comidas, con exceso visible y sin metas configuradas un acceso a configurarlas. Ruta: gentle-ai-worker. Risk: pendiente. Commit: —
- [ ] T5 (S1-S3) Cierre: jest, lint, tsc, build, e2e, visual y prueba en el teléfono con la APK. Ruta: padre. Commit: —

## Log
- L1 (Luca, original): "continuamos con el poryecto, vamos con la parte de hacer un dieta y saber que comer, quieor que investigues sobre nutricion cuerpo humona alimentacion y ver cual es la mejro dorma de armar todo esto"
- L2 (investigación y propuesta mía, en el chat; Engram `nutrition/intake-targets-planning-research`): 4 capas — (1) perfil + metas + lo que falta hoy; (2) gasto adaptativo con tendencia de peso + kcal registradas; (3) "¿qué como ahora?" con catálogo y porciones reales; (4) plan del día/semana por optimización. Fuentes: Mifflin-St Jeor (Frankenfield 2005), proteína 1,6-2,2 g/kg (Morton 2018), déficit 0,5-1 %/sem (Helms 2014), OMS 2023, Guías Alimentarias Argentinas, NASEM 2023.
- L3 (Luca eligió "Perfil completo + metas calculadas" frente a "Solo metas manuales primero"; mi propuesta de valores): sexo, nacimiento, altura; peso del último registro; 5 niveles de actividad 1,2/1,375/1,55/1,725/1,9; bajar 0,5 % o 1 %/semana, mantener, ganar +250 kcal; proteína 1,8 g/kg (1,6-2,2), grasa 25 %, carbos el resto; todo pisable a mano; consumido/meta/falta en Hoy y Comidas.
- L4 (Luca): "Dale así" — aprueba L3 y el ruteo caso 5 (Opus de punta a punta).
- D1 (decisión mía): los ajustes nutricionales viven en un registro propio de la feature de nutrición, no en la entidad de Perfil, para no tocar código compartido que usa todo el perfil (evita item 3). El peso se lee del registro de peso existente; no se duplica.
- D2 (decisión mía): T1 y T2 son independientes (datos vs. cálculo puro) y van en paralelo; T3 depende de ambas y T4 de T2 y T1.
