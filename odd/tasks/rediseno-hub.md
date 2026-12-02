# Rediseño del hub: áreas y diario de registros
Rama `feat/rediseno-hub` desde `3ae26e2`, apilada sobre `feat/escaner-porciones` · Entrega: single-pr · Publicación no autorizada (sin push, PR ni merge).
Ruteo: caso 5 (Opus), aprobado por el usuario en L3 · Referencia visual: `Design/forge-hub/04-areas-diario.html`.
Runner: `npm test` (Jest), `npm run lint`, `npm run build`, `npm run e2e`, `npm run e2e:pwa` y `npm run e2e:visual`.

## Specs
- S1: "me interesa que lo primero que vea sea el apartado por areasy me gustaria que abajo de eso se muestre el diario de registros" — Inicio muestra primero las áreas: Entrenar, Comidas, Cuerpo/Salud y Recorridos.
- S2: "me interesa que lo primero que vea sea el apartado por areasy me gustaria que abajo de eso se muestre el diario de registros" — debajo de las áreas se muestra el diario de registros.
- S3: "si, me interesa obviamente que se pueda hacer scroll para ver el diario de regsitros, que sigue" — Inicio se puede desplazar para ver el diario; la barra inferior queda fija.
- S4: "Por día, sin horas inventadas" — agrupar el diario por día y mostrar solo la información temporal disponible según D1.

## Tasks
- [x] T1 (S2, S4) Caso de uso de solo lectura para unificar los registros en `src/app/features/home`: reutilizar las fuentes de D2, agrupar por día en dominio puro y cubrir D1 con pruebas test-first. Ruta: gentle-ai-worker. RED: 2 de 3 fallaban con `[]`. GREEN: Jest 3/3, `tsc --noEmit` y ESLint OK. Risk: none. Commit: `1639e33`.
- [x] T2 (S1–S4) Página Inicio según `Design/forge-hub/04-areas-diario.html`: áreas arriba, diario desplazable abajo y estado vacío; resolver cómo convive Primer uso con el hub sin duplicarlo. Conectar `src/app/features/home/ui/home.routes.ts` desde `src/app/app.routes.ts` y preservar `/training` como Entrenar/Hoy. Ruta: gentle-ai-worker. RED/GREEN: Jest focalizado 10/10 en GREEN; suite 972/972 en 70 suites; `tsc --noEmit` y ESLint OK. Revisión nativa aprobada: linaje `review-3ea686d59ed42700`, acuse quemado, lentes riesgo y confiabilidad. Risk: item 3 (cambia la ruta de entrada que consumen otros flujos); verificador independiente diferido al cierre (T4). Commit: `b50b414`.
- [ ] T3 (S1, S3) Integrar Inicio y el acceso a las áreas en la navegación; mantener fija la barra inferior en el shell y ajustar el contrato de navegación en las pruebas del componente y en los journeys afectados de D2, incluida la aserción de cuatro pestañas según D6. Ruta: gentle-ai-worker. Risk: item 6 (la aserción de cantidad de pestañas no detecta por sí sola que el acceso a las áreas o la barra fija se rompan; cubrir ambos). Commit: pendiente.
- [ ] T4 (S1–S4) Cierre: cubrir el nuevo Inicio en e2e, regenerar y revisar solo las capturas afectadas, actualizar `Design/system.md` y correr los checks del encabezado. Ruta: gentle-ai-worker; el padre coordina la verificación y el cierre. Risk: none. Commit: pendiente.

Pronóstico: ~400 líneas o menos por unidad de trabajo como heurística, sin contar capturas generadas.

## Log
- L0 (contexto de la sesión anterior): quiere cambiar el diseño general porque "ya dejo de ser una app de gimnasio".
- L1: "me interesa que lo primero que vea sea el apartado por areasy me gustaria que abajo de eso se muestre el diario de registros"
- L2: "si, me interesa obviamente que se pueda hacer scroll para ver el diario de regsitros, que sigue"
- L3: "dale" (aprobación del plan y de la rama)
- L4 (selección del usuario): "Por día, sin horas inventadas".
- D1 (decisión): diario agrupado por día (Hoy, Ayer…); sesiones y recorridos con su hora real; comidas con su momento (Desayuno, Almuerzo…) porque `MealEntry` solo aporta `day`/`meal`/`updatedAt` para ubicarlas y `updatedAt` no es la hora de la comida; cuerpo como registro del día (`BodyEntry`, id = día). Sin "sueño": no existe en los datos y `HealthDay` solo ofrece datos diarios (pasos, distancia, kcal, FC, SpO₂).
- D2 (mapa del explorador, contrastado con la base):
  - Entrada y shell: `src/app/app.routes.ts:3-8` redirige `''` a `/training`; el shell vive en `src/app/shell/layout/app-layout.component.ts:23`. Los seis tabs se definen en `src/app/shell/navigation/bottom-nav.component.ts:64-71`; Comidas (`/nutrition`) y Salud (`/health`) no están en la barra. No existe `features/home`: crear `src/app/features/home/ui/home.routes.ts` y apuntar la raíz ahí, dejando `/training` como Entrenar/Hoy.
  - Entrenar: `src/app/features/training/ui/pages/training-home.page.ts:95` define `JOURNAL_SIZE` para el mini-diario de sesiones y en `:439` monta `FgFirstUseComponent`. Hoy Primer uso vive dentro de Entrenar y se superpone con el propósito del nuevo hub; resolver esa convivencia en T2.
  - Fuentes del diario (rutas relativas a `src/app/features/`): `training/domain/session.repository.ts:28` (`SessionRepository.getAllSessions(fromDate?)`); `nutrition/domain/use-cases/list-meal-entries.use-case.ts:6` (`ListMealEntriesUseCase.execute(fromDay, toDay)`); `health/domain/use-cases/list-body-entries.use-case.ts:6` (`ListBodyEntriesUseCase`); `activities/domain/use-cases/list-activities.use-case.ts:5` (`ListActivitiesUseCase`, usa `repo.list()` sin filtro: filtrar en memoria).
  - Pruebas: `e2e/visual/screens.spec.ts` mantiene Hoy (`hoy-*`) y Primer uso (`primer-uso-*`) en `/training`; el arranque visual navega a `/` (`:280`). Revisar en `e2e/journeys/`: `training.spec.ts`, `session-focus.spec.ts`, `session-history.spec.ts`, `onboarding.spec.ts:7` (J16.1), `touch-targets.spec.ts:53`, `health.spec.ts:54`, `routines.spec.ts:359`, `activities.spec.ts:216` (aserción de seis tabs), `narrow-screen.spec.ts` y `nutrition.spec.ts`.
- D3 (límite de slice): la rama supera las ~10k líneas respecto de `origin/main` por las ramas apiladas; los slices propios de esta feature se miden desde `3ae26e2`.
- D4 (Primer uso): si no hay rutinas, Primer uso sigue en Entrenar/Hoy (`/training`); Inicio no lo duplica.
- D5 (Comidas): `/nutrition` abre «Comidas del día» como página propia, reutilizando la sección existente sin quitarla de Salud. Se comparten los providers de lectura de las features.
- D6 (navegación): el diseño 04 y la aprobación prevalecen sobre la lista inicial de seis: Inicio (`/`), Entrenar (`/training`), Historial (`/history`) y Perfil (`/profile`). Historial reutiliza el diario de todas las áreas sin las tarjetas; Comidas, Salud y Recorridos se abren desde Inicio.
- D7 (Entrenar): Hoy tenía accesos condicionales (Ir a rutinas, la biblioteca en Primer uso y Ver todo en Diario), pero no ofrecía los tres destinos en todos los estados. Se agrega al final la sección «Entrenar» con Rutinas, Ejercicios y Progreso; se mantienen los accesos contextuales.
- L5 (T3, verificación local): RED 8 fallas en barra, shell, ruta de Historial y accesos de Entrenar; GREEN 387/387 en 19 suites. Playwright 68/68 (los diez archivos de D2), incluidas barra inmóvil al desplazar Inicio y cuatro pestañas a 320/360 px. ESLint de lo tocado y `tsc --noEmit -p tsconfig.app.json` OK. `tsc --noEmit` con la configuración raíz sigue en rojo con 199 diagnósticos en código de pruebas no modificado; T3 queda pendiente de cierre. Risk: item 3 por el contrato compartido de navegación. Sin capturas ni commit.
