# Gifting Rabbit — App móvil

App para Android e iOS hecha con [Capacitor 8](https://capacitorjs.com) + Vite (JavaScript, sin framework).
Usa el **mismo backend PHP** que la web a través de `api/index.php`, así que las funciones, permisos y el algoritmo
del sorteo son exactamente los mismos.

## Requisitos

- Node.js 22 o superior
- **Android:** [Android Studio](https://developer.android.com/studio) (incluye el SDK y Java 21)
- **iOS:** una Mac con Xcode 16 o superior

## Primera vez

```bash
cd mobile
npm install
cp .env.example .env      # y pon la URL de tu servidor
```

Antes de usar la app, corre en la base de datos (phpMyAdmin > SQL):

1. `sql/security_migration.sql` (si no lo has hecho)
2. `sql/api_migration.sql`

## Desarrollo en el navegador

```bash
npm run dev
```

Abre la URL que te muestra. La API acepta peticiones desde `http://localhost:<puerto>`.

## Probar en un teléfono

```bash
npm run android   # compila, sincroniza y abre Android Studio → botón ▶ con tu teléfono conectado
npm run ios       # (en Mac) compila, sincroniza y abre Xcode → botón ▶
```

Cada vez que cambies algo en `src/`, vuelve a correr el comando (o `npm run sync`).

## Publicar

### Android (Play Store)
1. `npm run android`
2. En Android Studio: **Build → Generate Signed App Bundle / APK → Android App Bundle**.
3. Crea tu llave de firma la primera vez y **guárdala bien** (sin ella no puedes publicar actualizaciones).
4. Sube el `.aab` a [Google Play Console](https://play.google.com/console) (cuenta de 25 USD, pago único).

### iOS (App Store)
1. `npm run ios` en una Mac.
2. En Xcode: elige tu equipo en **Signing & Capabilities**, luego **Product → Archive → Distribute App**.
3. Se sube a [App Store Connect](https://appstoreconnect.apple.com) (Apple Developer Program, 99 USD al año).

### APK para descargar desde la web (giftingrabbit.theblux.com/app)
1. En Android Studio: **Build → Generate Signed App Bundle / APK → APK → release**, con tu llave de firma.
2. Renombra el archivo a `giftingrabbit.apk` y súbelo al servidor en la carpeta **`downloads/`** (junto a `index.php`).
3. Listo: la página `/app` muestra el botón con el tamaño y la fecha. Para actualizar, reemplaza el archivo.

Usa siempre la **misma llave** para firmar: Android solo deja actualizar la app encima si la firma coincide.

### APK de prueba sin instalar nada
Cada push que cambie `mobile/` compila un APK en GitHub Actions:
pestaña **Actions → App Android (APK de prueba) → Artifacts → giftingrabbit-apk**.
Lo pasas al teléfono y lo instalas (Android pedirá permitir "orígenes desconocidos").
La URL del servidor se configura en el repo: **Settings → Secrets and variables → Actions → Variables → `VITE_API_URL`**.

Antes de cada versión nueva en las tiendas, sube `version` en `package.json`, `versionCode`/`versionName`
en `android/app/build.gradle` y la versión en Xcode.

## Estructura

```
mobile/
├── src/
│   ├── main.js          rutas y arranque (botón atrás de Android, splash)
│   ├── api.js           llamadas a la API y sesión (token guardado en el teléfono)
│   ├── router.js        navegación entre pantallas
│   ├── ui.js            plantillas con escape de HTML, avisos, hojas y diálogos
│   ├── native.js        compartir y copiar (plugins nativos)
│   └── pages/           pantallas: login, inicio, intercambio, formulario, perfil, ajustes
├── public/img/          logos e imágenes (las mismas de la web)
├── assets/              ícono y splash originales (`npx @capacitor/assets generate` los regenera)
├── android/  ios/       proyectos nativos generados por Capacitor
└── capacitor.config.json
```

## Cómo habla con el servidor

`POST {VITE_API_URL}/api/index.php?action=<acción>` con JSON (o `multipart/form-data` para imágenes)
y la cabecera `X-Auth-Token`. La respuesta siempre es `{"result": ...}` con los mismos códigos que la web
(`1` ok, `0` error, `5` sin sesión, `6` sin permiso, `7` menos de 3 participantes, etc.).

En lugar de reCAPTCHA (que no funciona dentro de una app), la API limita los intentos por IP en login,
registro, recuperación de contraseña y contacto.
