# Cómo ver la app con Expo Go

## Paso 1 — Instalar Node.js (solo una vez)

1. Ve a: https://nodejs.org
2. Descarga e instala la versión **LTS** (el botón verde grande)
3. Reinicia la computadora

## Paso 2 — Instalar Expo CLI

Abre PowerShell y ejecuta:
```
npm install -g expo-cli
```

## Paso 3 — Instalar Expo Go en tu celular

- **Android**: Busca "Expo Go" en Play Store e instálalo
- (también funciona en iPhone con App Store)

## Paso 4 — Abrir el proyecto

1. Abre PowerShell
2. Navega a la carpeta del proyecto:
   ```
   cd C:\Users\soporte\Desktop\Proyectos\BajasExpo
   ```
3. Instala las dependencias (solo la primera vez):
   ```
   npm install
   ```
4. Inicia el servidor:
   ```
   npx expo start
   ```
5. Aparecerá un **código QR** en la pantalla

## Paso 5 — Ver la app en tu celular

- **Android**: Abre la app **Expo Go** → toca "Scan QR code" → escanea el QR
- La app cargará en tu celular en segundos

> ⚠️ Tu computadora y tu celular deben estar conectados a la **misma red WiFi**

## Uso normal

Cada vez que quieras usar la app:
1. Ejecuta `npx expo start` en PowerShell (desde la carpeta del proyecto)
2. Escanea el QR con Expo Go
3. Llena el formulario y toca **"Generar Excel"**
4. El archivo se comparte directamente desde el celular

## Para generar el APK definitivo (sin necesitar la computadora)

```
npx expo build:android
```
o con EAS Build:
```
npm install -g eas-cli
eas build -p android --profile preview
```
