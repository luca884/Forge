# Avisos abiertos del rediseño Cuaderno

Cierra los avisos que dejó `odd/tasks/rediseno-cuaderno.md` (L23, L27, L33). Rama `feat/avisos-rediseno`.
Modelo: caso 4 (plan claro, ejecución por workers).

## Specs
- S1 Orden de los días de Full body: ya no se reproduce. `dexie-training-day.repository.ts:28-29` ordena por `createdAt` y, si empatan, por nombre con `numeric: true`. Lo cubre `dexie-training-day.repository.spec.ts`. Solo se registra.
- S2 Plantilla con biblioteca solo de ejercicios propios. Decisión de Luca: "Agregar solo los que falten". Al aplicar una plantilla, si la biblioteca ya tiene ejercicios, se agregan los del catálogo que esa plantilla necesita y que no estén, así los días quedan armados. La biblioteca vacía sigue sembrándose como hoy.
- S3 Push / Pull / Piernas: el texto "6 días · volumen alto" pasa a "3 días · volumen alto".
- S4 Un solo formateador de placas: se borra la copia privada de `progress/ui/helpers/format-tracking-value.ts` y se usa la función compartida de `training/ui/format-plates.ts`, movida a un lugar compartido.
- S5 "placa 6 × 12": se borran `formatTarget` y `formatPreviousBest` de `progression-target-calculator.ts`, que solo usan sus specs, junto con sus casos.
- S6 Correcciones menores de L23 que siguen abiertas:
  - A2: el test de lb de Resumen cambia la unidad después de crear el componente.
  - A4: una descripción hecha solo de espacios no deja un hueco en Hoy; crear y editar rutina la recortan.
  - B4: en `routine-card` el respaldo numérico no pega números de varias cifras ("Día 10" no da "D1").
  - C6: un test donde el récord más reciente no es la fecha de la mejor marca.
  - C1: el comentario de `LineChartComponent` describe `AfterViewChecked` y el `effect`.
  - C4: el gráfico de tendencia semanal no envuelve las marcas del eje en el `role="group"` de las barras; se revisa el espaciado entre barras con capturas.
  - C2 y la línea "Semana del…" ya están resueltos; solo se registran.
- S7 `npx tsc -p tsconfig.spec.json --noEmit` termina sin errores. Hoy da 191 errores en 26 archivos.
- S8 Se borra el input `lastSet` de `set-logger.component.ts`, que nadie usa, con su bloque de plantilla y sus casos.

## Tasks
- [x] T0 Registrar el cierre de R2-002 en navegacion-atras.md (D5). Commit: 18883c7.
- [x] T1 (S1) Registrado, sin cambio de código.
- [x] T2 (S2) Reabierta por V1 y corregida en 6cb3bf6: `normalizeExerciseName` (trim + minúsculas) en la siembra y en la búsqueda. Verificado: RED 4 → GREEN 21/21 y jest 222/2689. Plantilla agrega los ejercicios faltantes. Ruta: gentle-ai-worker. Risk: item 3 (siembra compartida con el primer uso). Verificado: specs de foco 15/15 (RED 2 fallas → GREEN) y jest 222 suites, 2675 tests. Verificador independiente pendiente para el cierre. Commit: 3227161.
- [x] T3 (S3) Texto "3 días". Ruta: gentle-ai-worker. Risk: none. Verificado: specs de foco 14/14 (RED 2 → GREEN). Pendiente en T9: actualizar las capturas `primer-uso-{dark,light}`, que todavía muestran "6 días". Commit: 1ade877.
- [x] T4 (S4) Formateador de placas único, en `core/shared/ui/format-plates.ts`; los archivos los movió el padre con `git mv`. Ruta: gentle-ai-worker. Risk: item 3 (lo usan seis pantallas). Verificado: los mismos 17 tests antes y después, jest 222/2675 y lint. Commit: 6b316b6.
- [x] T5 (S5) Borrar los formateadores muertos del calculador. Ruta: gentle-ai-worker. Risk: none. Verificado: `rg` sin llamadores reales; el spec del calculador pasó 53 tests antes y los 44 que quedan después; jest y lint. Commit: ac16a32.
- [x] T6 (S8) Borrar `lastSet`. Ruta: gentle-ai-worker. Risk: none. Verificado: `rg` sin bindings; jest 222/2675 y lint. Commit: 41c4a19.
- [x] T7 (S6) Menores de L23. Va después de T4 porque los dos tocan training-home. Ruta: gentle-ai-worker. Risk: none. Verificado: RED 143/152 → GREEN 152/152, jest 222/2683 y lint. No se cambió el espaciado de C4 porque L23 no pide un valor; se mide en T9. Commit: 95ee45f.
- [x] T8 (S7) tsc de specs en cero. Va después de T2 a T7. Ruta: gentle-ai-worker (se colgó al final; el padre verificó su trabajo). Risk: none. Verificado: tsc da exit 0; no hay `ts-ignore`, `ts-expect-error` ni `any`; 47 aserciones cambiadas, todas equivalentes; jest 222/2689 y lint. Commit: 48bd8e3.
- [x] T9 Cierre: jest 222/2689, lint, tsc de specs en 0, build, e2e 98/98 (ver E4) y visual 36/38 al comparar. Las 2 diferencias son las de primer uso (solo el dígito de "3 días") y se actualizaron. Queda pendiente medir el espaciado de C4: las capturas de Progreso no muestran las barras. Commit: ver el de capturas.

## Log
- L1 (Luca): "continuamos" → "vamos con ese orden" (el orden propuesto: registrar R2-002 y después los avisos del rediseño).
- E1 (explorador, main fa8587a): estado de cada aviso, con la evidencia que citan S1 a S8.
- L2 (Luca, sobre S2): "Agregar solo los que falten".
- L3 (Luca, sobre S3): "3 días · volumen alto".
- D1 (decisión mía): S5 borra los métodos muertos en vez de cambiarles el texto. S8 borra `lastSet` porque el canvas de Sesión no lo pide.
- V1 (verificador independiente): S4 cumple. S2 no cumple: los nombres se comparan exactos y la app usa `trim().toLowerCase()`. Con un ejercicio propio "sentadilla", aplicar Full body agrega un "Sentadilla" duplicado. Pasa en `ensureForNames` y en el mapa de `apply-routine-template.use-case.ts:64-66`. Nota menor: el rename de format-plates quedó en el commit 3227161 y no en el de T4.
- D2: el corte de ~400 líneas queda después de 6cb3bf6 (446 líneas). La forma de entrega se decide al publicar.
- V2 (verificador independiente, sobre 6cb3bf6): S2 cumple. `normalizeExerciseName` aplica la misma regla que crear y editar ejercicio. Las pruebas con "sentadilla", "SENTADILLA" y "  sentadilla\t" no generan duplicados, y aplicar la plantilla dos veces no agrega nada. Queda una mejora menor sin hacer: crear y editar ejercicio siguen con su copia de la regla en vez de usar el helper.
- E5: la evaluación de RDD sobre origin/main..HEAD dio riesgo medio y no pidió revisión nativa (reviewDue false).
- E4 (cierre): build OK. La primera corrida e2e dio 93/98 y tardó 1,1 h; la Mac estaba con 5,9 GB de swap (la VM de Docker con 12 GB y los servidores de ferretería). Al re-correr, 4 de las 5 fallas pasaron. J26.4 falló porque `page.goto` excedió el tiempo con el servidor de desarrollo, y después pasó contra el build servido con http-server (body.spec 5/5). Total: 98/98.
- E3: `meal-form.page.spec.ts:786` falló una vez con el catálogo ocupado mientras varios workers corrían jest al mismo tiempo. Aislado pasó, y la suite completa también (222/2675).
- E2: `npx tsc -p tsconfig.spec.json --noEmit` da exit 2, con 191 errores en 26 archivos.
