# Forge en Android (Health Connect)

Health Connect solo se puede leer desde la app nativa de Android. La PWA de Cloudflare Pages
sigue igual y muestra únicamente los datos que ya están guardados en el dispositivo (también los que
vengan de un respaldo); no lee nada nuevo.

## Requisitos
- JDK 21 (`brew install openjdk@21`). Capacitor 8 no compila con el JDK 25 de Android Studio.
- Android SDK en `~/Library/Android/sdk`.
- Un teléfono con Health Connect y la app de tu reloj (GloryFit) sincronizando con él.

## Compilar el APK de prueba
```sh
export JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home
npm run android:apk
```
El APK queda en `android/app/build/outputs/apk/debug/app-debug.apk`.

## Instalar
```sh
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```
Al abrir Salud en la app, Android pide el permiso de lectura de Health Connect.

## Qué se lee
Solo lectura de pasos, distancia, calorías totales, frecuencia cardíaca y saturación de oxígeno.
Los permisos de escritura y los demás tipos de dato se quitan del manifiesto
(`android/app/src/main/AndroidManifest.xml`).

Pasos, distancia y calorías llegan de tres orígenes y no se suman (se triplicarían):
- **Pasos:** el mayor de los dos totales del día, el del celular (Samsung Health, que escribe una sola
  muestra de 24 h por día; si no hay, las del sensor del teléfono) o el del reloj (GloryFit,
  `com.yc.gloryfit`).
- **Distancia:** por cada hora, la fuente que cubrió más (sensor del teléfono o reloj); se suman las horas.
- **Calorías:** solo el reloj. Son calorías de actividad y salen muy bajas; no sirven como gasto del día.
- **Frecuencia cardíaca y saturación de oxígeno:** se toman de cualquier fuente; hoy solo las escribe el reloj.

Al volver a sincronizar, los días de los últimos 7 (30 la primera vez) se recalculan con esta regla y
reemplazan los guardados.

## Código de barras
En la app de Android el código del envase se puede escanear con la cámara desde el alta de la comida
y desde el catálogo de alimentos. En la PWA el botón no aparece: ahí el código se escribe a mano.

- El plugin es `@capacitor/barcode-scanner`, fijado exactamente en 3.1.5 (declara Capacitor >=8, MIT y
  minSdk 26, el mismo de `android/variables.gradle`). Se carga recién al escanear, así que no entra al
  bundle inicial de la web.
- Escanea con ZXing, que corre en el teléfono: la imagen no se manda a ningún lado y al proveedor de
  productos solo se le pregunta por un código.
- El permiso `CAMERA` lo declara el motor del escáner (`ionbarcode-android`) y el manifiesto lo deja
  como opcional (`android.hardware.camera` y `android.hardware.camera.autofocus` con
  `required="false"`): en un equipo sin cámara la app se instala igual y la carga sigue a mano.
- Cancelar el escaneo, negar el permiso o no tener cámara no dejan nada escuchando ni envían nada, y no
  tocan lo que ya estaba escrito: el camino numérico y la carga manual quedan como siempre.
- Un código escaneado que no es un GTIN (8, 12 o 13 dígitos con dígito verificador válido) queda a la
  vista en el campo y no consulta a nadie.

## Cambios de código web
Después de cambiar la web, `npm run android:sync` copia el build a `android/`.
