# Comidas como tablero: consumido, agregar rápido y comidas plegables
Rama `feat/comidas-tablero` (sobre main 5d6250d, sin publicar). Área Comidas (también embebida en Salud). Implementa el diseño elegido `design/comidas-rediseno/01-tablero.html` (los otros dos son alternativas) con agua, Frecuentes y Favoritos de alimentos y platos.
Ruteo de modelo: caso 5 (Opus de punta a punta), aprobado por Luca (L5). Runner: `npm test` (jest), `npm run lint`, `npm run build`, `npm run e2e`, `npm run e2e:pwa`, `npm run e2e:visual` (Docker); `npm run android:apk` con JDK 21 para el teléfono.

## Specs
- S1: "quiero modificar el apartado de comidas, en si, no se llega a distinguir la informacion que hay en esa panalla pensaba en cartelaes mas grandes y que sea un poco mas descripctivo y abajo de lo que ya existe poner las comidas mas recurrentes, por ejemplo un vaso de agua, etc. o comidas que yo ponga como favoritas"
- S2: "me gusta la primera pero cambiaria el orden, 1 consumido hoy 2 agregar rapido 3 comidas del dia, y que cada uno almuezrxzo cena etc. quese puedan desplegar y solapar"
- S3: "que favorits y frecuentes se puedean desplegar tambien"
- S4: "Con agua; favoritos de alimentos y platos" — alcance elegido (L5).
- S5 (diseño aprobado, `design/comidas-rediseno/01-tablero.html`):
  - S5.1 Consumido hoy: anillo de kcal con "Faltan N kcal" (o "+N de más"), una tarjeta grande por macro con su "Faltan"/exceso (con ícono y texto, no solo color) y las calorías quemadas de Health Connect. Sin metas: "Configurar metas".
  - S5.2 Agregar rápido: selector "Se suma a" (momento sugerido por la hora, editable), vaso de agua siempre visible, Frecuentes (más registrados en las últimas 4 semanas) y Favoritos (alimentos y platos con estrella), ambos plegables con su cantidad; Frecuentes abierto y Favoritos plegado. Un toque agrega y muestra un aviso con "Deshacer".
  - S5.3 Comidas del día: Desayuno, Almuerzo, Merienda, Cena y Snack plegables con cantidad y subtotal de kcal; abierto el momento sugerido; vacíos con "Sin comidas"; "Expandir todo / Contraer todo"; los platos siguen agrupados dentro de su momento; al agregar rápido a un momento plegado se actualiza su encabezado y se resalta.
  - S5.4 Navegación de días, "+ Agregar comida", Mis alimentos, Mis platos y Metas siguen disponibles.

## Tasks
- [ ] T1 (S4, S5.2) Datos: favorito en alimentos y platos guardados (campo aditivo); registros de agua por día (ml); Dexie nueva versión y respaldo v10 que restaura v1-v9, rechaza filas inválidas antes de escribir y guarda solo campos conocidos. Ruta: gentle-ai-worker. Risk: item 1 (formato persistido y respaldo). Commit: —
- [ ] T2 (S5.2, S5.3) Dominio puro: Frecuentes (alimentos y platos más registrados en las últimas 4 semanas, con los gramos de la última vez) y momento sugerido por la hora. Ruta: gentle-ai-worker. Risk: none. Commit: —
- [ ] T3 (S4, S5.2) Casos de uso: agregar rápido un alimento (gramos de la última vez o la porción), un plato (×1) o un vaso de agua (250 ml) al momento elegido; deshacer exactamente lo agregado; marcar y desmarcar favorito. Ruta: gentle-ai-worker. Risk: pendiente. Commit: —
- [ ] T4 (S1-S5) UI: Comidas como tablero según el diseño (Consumido hoy, Agregar rápido, Comidas del día plegables), estrellas en Mis alimentos y Mis platos, también en la vista embebida de Salud; e2e y capturas. Ruta: gentle-ai-worker. Risk: pendiente. Commit: —
- [ ] T5 (S1-S5) Cierre: jest, lint, tsc, build, e2e, PWA, visual y prueba en el teléfono. Ruta: padre. Commit: —

## Log
- L1 (Luca): ver S1 (texto original completo, termina en "que pensa, dame dsitintos disenos").
- L2 (yo): tres direcciones en `design/comidas-rediseno/` (01 Tablero, 02 Por momento, 03 Descriptivo) con datos sintéticos; el agua se marcó como capacidad nueva.
- L3 (Luca): ver S2 — eligió 01 con otro orden y momentos plegables; se rehízo 01.
- L4 (Luca): "dale perfecto y que favorits y frecuentes se puedean desplegar tambien, luego implementamos" — se rehízo 01.
- L5 (Luca): "implementa" y eligió "Con agua; favoritos de alimentos y platos" con caso 5.
- D1 (decisiones mías, sin pedido explícito): agua = registros de 250 ml por toque sumados por día (sin meta de agua, no pedida); Frecuentes = top 6 por cantidad de registros en 28 días (un plato cuenta una vez por registro); agregar rápido un alimento usa los gramos de su último registro (o la porción del envase, o 100 g); un plato se agrega ×1; momento sugerido por hora local: antes de 11 Desayuno, antes de 15 Almuerzo, antes de 19 Merienda, si no Cena; datos de prueba sintéticos (repo público). T1 y T2 en paralelo; T3 después de T1; T4 después de todo.
