/**
 * Íconos de línea que sustituyen a los emojis al dibujar texto (ver AppText.js).
 * Valor: nombre de Ionicons, o { nombre, color } cuando el color tiene significado.
 * Un emoji que no esté aquí se muestra tal cual.
 */
export const ICONOS = {
  // Acciones
  '✕': 'close', '×': 'close', '❌': 'close', '＋': 'add', '➕': 'add', '✏️': 'create-outline', '✏': 'create-outline',
  '🗑️': 'trash-outline', '🗑': 'trash-outline', '🔍': 'search', '💾': 'save-outline', '🔄': 'refresh', '⏳': 'hourglass-outline',
  '📥': 'download-outline', '📎': 'attach-outline', '☁': 'cloud-upload-outline', '👁️': 'eye-outline', '👁': 'eye-outline', '🙈': 'eye-off-outline',
  '←': 'arrow-back', '‹': 'chevron-back', '›': 'chevron-forward', '↑': 'arrow-up', '▲': 'chevron-up', '▼': 'chevron-down', '▾': 'chevron-down', '🔽': 'filter-outline',
  '✓': 'checkmark', '✔': 'checkmark', '✗': 'close', '☑': 'checkbox', '☐': 'square-outline',
  // Estados
  '✅': { nombre: 'checkmark-circle', color: '#10B981' }, '🔴': { nombre: 'ellipse', color: '#EF4444' },
  '🚫': 'ban-outline', '⚠️': 'warning-outline', '⚠': 'warning-outline', '🕐': 'time-outline', '📴': 'cloud-offline-outline',
  // Datos
  '📅': 'calendar-outline', '🏷️': 'pricetag-outline', '🏷': 'pricetag-outline', '🔖': 'bookmark-outline', '🔢': 'barcode-outline', '🎫': 'ticket-outline',
  '👤': 'person-outline', '🏢': 'business-outline', '📍': 'location-outline', '📂': 'folder-outline', '📁': 'folder-outline',
  '📋': 'clipboard-outline', '📝': 'document-text-outline', '📄': 'document-outline', '💬': 'chatbox-ellipses-outline', '📊': 'stats-chart-outline', '📈': 'trending-up-outline',
  '📦': 'cube-outline', '🌡️': 'thermometer-outline', '🌡': 'thermometer-outline', '💰': 'cash-outline', '💡': 'bulb-outline',
  '📷': 'camera-outline', '🖼️': 'image-outline', '🖼': 'image-outline', '✍️': 'pencil-outline', '✍': 'pencil-outline', '🔐': 'key-outline', '🔒': 'lock-closed-outline',
  // Equipos
  '💻': 'laptop-outline', '🖥️': 'desktop-outline', '🖥': 'desktop-outline', '📱': 'phone-portrait-outline', '🖨️': 'print-outline', '🖨': 'print-outline',
  '❄️': 'snow-outline', '❄': 'snow-outline', '🔋': 'battery-charging-outline', '⚡': 'flash-outline', '🌐': 'globe-outline', '📡': 'radio-outline',
  '📶': 'cellular-outline', '🛰️': 'planet-outline', '🛰': 'planet-outline', '🔧': 'construct-outline', '⚙️': 'settings-outline', '⚙': 'settings-outline',
  '♻️': 'leaf-outline', '♻': 'leaf-outline', '🧹': 'sparkles-outline',
};

// Primero las claves largas: '✏️' (con selector de variante) antes que '✏'
const claves = Object.keys(ICONOS).sort((a, b) => b.length - a.length);
export const RE_ICONOS = new RegExp(`(${claves.join('|')})`, 'u');
const RE_TODOS = new RegExp(`(${claves.join('|')})\\s*`, 'gu');

/** Quita los íconos de un texto; para etiquetas, que se leen mejor sin adornos */
export function sinIconos(texto) {
  return typeof texto === 'string' ? texto.replace(RE_TODOS, '').trim() : texto;
}
