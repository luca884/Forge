# Navegación con Atrás y porción sin "cada 100 g"
Rama `feat/elegir-alimento` (sobre 8badef3, sin publicar). Shell (botón Atrás de Android y flechas ‹ de cada pantalla) y Comidas (tarjeta "Alimento elegido").
Runner: `npm test` (jest), `npm run lint`, `npm run build`, `npm run e2e`, `npm run e2e:visual` (Docker); `npm run android:apk` con JDK 21 para probar en el teléfono.

## Specs
- S1: "en muchos casos cuando voy con el boton de atras me redirije a cualquier otra pantalla nada relaiconada" — el Atrás de Android y la flecha ‹ de cada pantalla tienen que llevar siempre a la pantalla padre lógica, nunca a una pantalla vieja del historial.
- S2: "al momento de registrar una comida, me aparece el valor de 100 gramos y luego el de la porcion recomendada por el alimento del paquete, el de 100 gr borralo" — en Registrar comida, si el alimento tiene porción del envase, la tarjeta "Alimento elegido" no muestra la línea de valores "cada 100 g".
- S3: "proba toda la app vos" — el padre recorre la app en el teléfono con la APK real después de los arreglos.

## Tasks
- [x] T1 (S1) Navegación jerárquica: un único servicio de "subir" usado por el Atrás de Android, las flechas ‹ y los regresos después de Guardar; corrige destinos viejos (`/health` desde Comidas). Ruta: gentle-ai-worker. Risk: item 3 (shell compartido por todas las pantallas). Verificado: jest 2682, e2e 98/98, lint, build; verificador independiente S1 cumplido; revisión nativa `review-c01b2c1956c0c4df` aprobada (D3). Commits: b62b32f, b321de3 (doble Atrás, D3).
- [x] T2 (S2) Ocultar "cada 100 g" en la tarjeta "Alimento elegido" de Registrar comida cuando hay porción del envase. Ruta: gentle-ai-worker. Risk: none. Verificado: jest 2682, e2e 98/98, build. Commit: b6daf93.
- [ ] T3 (S3) Cierre: jest, lint, build, e2e, visual y recorrido en el teléfono. Commit: —

## Log
- L1 (Luca, original): "proba toda la app vos, en muchos casos cuando voy con el boton de atras me redirije a cualquier otra pantalla nada relaiconada, proba como esta todo vos, y tambien al momento de registrar una comida, me aparece el valor de 100 gramos y luego el de la porcion recomendada por el alimento del paquete, el de 100 gr borralo"
- E1 (evidencia en el teléfono, APK de 8badef3): Inicio → Comidas → cambiar de día → Atrás → Inicio → Atrás terminó en `/health` y luego en `/nutrition/foods` (historial viejo). En Alimentos, la flecha ‹ llevó a `/health` (Salud) en vez de a Comidas.
- E2 (mapeo): `app.component.ts:51-66` usa `history.back()` en toda pantalla no raíz; las flechas ‹ y los regresos después de Guardar hacen `router.navigate` (agregan entradas) con destinos fijos y algunos viejos: `meal-form.page.ts:165` y `foods.page.ts:100` → `/health`. El historial crece en zigzag y Atrás lo recorre.
- D1 (decisión mía, UX de Android): Atrás = subir a la pantalla padre de la ruta. Si la entrada anterior del historial es ese padre se usa `history.back()`; si no, se navega al padre con `replaceUrl` (sin agregar entradas). Inicio minimiza la app; Entrenar, Historial y Perfil van a Inicio; con un diálogo abierto, Atrás lo cierra (se conserva 8badef3); la sesión en vivo sigue yendo a `/training`.
- D3: la revisión nativa aprobó T1 con avisos; se corrigieron el doble Atrás rápido (dos pops), el comentario del modelo de historial y el guardado de la agenda semanal (b321de3). Queda abierto R2-002: la regla "omitir day si es hoy" está repetida y el enlace de editar y el botón de agregar difieren dentro de Salud.
- D4 (aviso del verificador): Salud → Agregar comida → Guardar o ‹ ahora termina en Comidas (`/nutrition`), no en Salud, porque el padre del formulario es Comidas.
- D2 (interpretación mía de L1): "el de 100 gr" = la línea "… cada 100 g" de la tarjeta "Alimento elegido". Sin porción del envase se mantiene, porque es la única referencia. La grilla de Elegir alimento no cambia.
