# Exportar respaldo e historial en el APK

En el APK, "Exportar respaldo (JSON)" y "Exportar historial (CSV)" muestran el aviso de éxito pero no guardan ningún archivo. Rama `fix/exportar-apk`.
Modelo: caso 1 (conocido, acotado). Risk: item 5 (dependencias nuevas: @capacitor/filesystem y @capacitor/share).

## Specs
- S1 En el APK, exportar respaldo o historial escribe el archivo con @capacitor/filesystem en la caché de la app y abre el menú de compartir del sistema con @capacitor/share. Desde ahí Luca elige el destino: Drive, WhatsApp, mail o "Guardar en el dispositivo". Decisión de Luca (L2): "dale me parece bien" a la opción 1, abrir el menú de compartir.
- S2 En el navegador o la PWA la descarga sigue igual que hoy (blob + anchor).
- S3 Si compartir falla, aparece el aviso de error que ya existe ("No se pudo exportar…") y no uno de éxito. Si Luca cierra el menú de compartir sin elegir nada, no es un error.

## Tasks
- [x] T1 (S1-S3) FileDownloadService decide por plataforma (Capacitor nativo o web), con tests. Ruta: gentle-ai-worker. Risk: item 5. Verificado: RED 8 → GREEN 61/61, jest 222/2698 y lint. Commit: 3885923 (incluye el registro de los plugins en Gradle).
- [x] T2 Cierre: jest, lint, build, `cap sync`, APK y prueba en el teléfono (exportar y ver el menú de compartir).

## Log
- L1 (Luca): "dale" (arreglar el bug de exportar en el APK).
- E1: `file-download.service.ts` usa `URL.createObjectURL` + anchor. La WebView de Capacitor no descarga blobs: el toast dice "Respaldo exportado" y no hay ningún archivo en /sdcard.
- L2 (Luca): "dale me parece bien" (opción 1: menú de compartir).
- E2 (teléfono SM-A146M, APK de 3885923): `cap sync` encontró filesystem 8.1.6 y share 8.0.3. "Exportar respaldo (JSON)" abre el menú de compartir con forge-respaldo-2026-12-08.json (Drive, Gmail, WhatsApp…), y cerrarlo con Atrás no muestra ningún aviso. "Exportar historial (CSV)" abre el menú con forge-historial-2026-12-08.csv.
- V1 (verificador independiente): S1, S2 y S3 cumplen, sin blockers. El FileProvider de la app (`cache-path`) ya cubre `Directory.Cache`. 'Share canceled' es el texto exacto de `SharePlugin.java:79`. Las versiones están fijas y el lockfile solo agrega synapse, que es dependencia de filesystem. Aviso: en algunos casos Android reporta CANCELED después de compartir de verdad, y entonces no aparece el aviso de éxito. Para comprobarlo hay que compartir a Drive.
- D1: el padre instaló @capacitor/filesystem 8.1.6 y @capacitor/share 8.0.3 con `--save-exact`.
