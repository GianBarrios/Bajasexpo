// ─── Configuración del servidor web pahosa-web ───────────────────────────────
//
// La app móvil usa este URL para subir fotos a Google Drive a través del
// endpoint /api/upload-foto del servidor Next.js.
//
// EN DESARROLLO:
//   1. Asegúrate de que el servidor web esté corriendo: npm run dev
//   2. Encuentra la IP de tu PC en Windows: abre CMD y escribe "ipconfig"
//      Busca "Dirección IPv4" (ejemplo: 192.168.1.45)
//   3. Cambia la IP de abajo por la tuya
//   4. El celular y la PC deben estar en la misma red WiFi
//
// EN PRODUCCIÓN:
//   Cambia esto por la URL de tu dominio, ej: 'https://pahosa.tu-dominio.com'
//
export const WEB_API_URL = 'https://pahosa-web.vercel.app';
