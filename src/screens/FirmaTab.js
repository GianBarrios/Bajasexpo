import React, { useRef, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Platform,
} from 'react-native';
import { WebView } from 'react-native-webview';

// ── HTML interno del canvas de firma ─────────────────────────────────────────
const HTML_FIRMA = `
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no"/>
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  body {
    background:#f9fafb;
    display:flex; flex-direction:column;
    align-items:center; justify-content:center;
    height:100vh; overflow:hidden;
    touch-action:none;
  }
  #wrap {
    position:relative;
    border:2px dashed #9ca3af;
    border-radius:12px;
    overflow:hidden;
    background:#fff;
  }
  /* Canvas de fondo: línea guía (no se exporta) */
  #bg-canvas {
    position:absolute;
    top:0; left:0;
    pointer-events:none;
  }
  /* Canvas de trazos: firma del usuario (se exporta) */
  #canvas {
    position:relative;
    background:transparent;
    cursor:crosshair;
    display:block;
    touch-action:none;
  }
</style>
</head>
<body>
<div id="wrap">
  <canvas id="bg-canvas"></canvas>
  <canvas id="canvas"></canvas>
</div>

<script>
  const canvas   = document.getElementById('canvas');
  const ctx      = canvas.getContext('2d');
  const bgCanvas = document.getElementById('bg-canvas');
  const bgCtx    = bgCanvas.getContext('2d');
  const wrap     = document.getElementById('wrap');

  function dibujarGuia() {
    bgCtx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);
    const W = bgCanvas.width;
    const H = bgCanvas.height;
    const guiaY = Math.round(H * 0.68);

    // Línea guía
    bgCtx.beginPath();
    bgCtx.moveTo(W * 0.06, guiaY);
    bgCtx.lineTo(W * 0.94, guiaY);
    bgCtx.strokeStyle = '#b0b0b0';
    bgCtx.lineWidth = 1.5;
    bgCtx.stroke();

    // Etiqueta
    bgCtx.font = '12px sans-serif';
    bgCtx.fillStyle = '#b0b0b0';
    bgCtx.fillText('Firme aquí', W * 0.06, guiaY - 5);
  }

  function resize() {
    const W = window.innerWidth  - 32;
    const H = window.innerHeight - 24;

    // Preservar trazos del usuario
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);

    canvas.width   = W;  canvas.height   = H;
    bgCanvas.width = W;  bgCanvas.height = H;
    wrap.style.width  = W + 'px';
    wrap.style.height = H + 'px';

    ctx.putImageData(imgData, 0, 0);
    ctx.lineWidth   = 2.5;
    ctx.lineCap     = 'round';
    ctx.lineJoin    = 'round';
    ctx.strokeStyle = '#1a1a2e';

    dibujarGuia();
  }
  resize();
  window.addEventListener('resize', resize);

  let drawing = false;

  function getPos(e) {
    const r = canvas.getBoundingClientRect();
    const src = e.touches ? e.touches[0] : e;
    return { x: src.clientX - r.left, y: src.clientY - r.top };
  }

  function start(e) {
    e.preventDefault();
    drawing = true;
    const {x,y} = getPos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  }
  function move(e) {
    e.preventDefault();
    if (!drawing) return;
    const {x,y} = getPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  }
  function end(e) {
    e.preventDefault();
    drawing = false;
  }

  canvas.addEventListener('mousedown',  start, { passive:false });
  canvas.addEventListener('mousemove',  move,  { passive:false });
  canvas.addEventListener('mouseup',    end,   { passive:false });
  canvas.addEventListener('touchstart', start, { passive:false });
  canvas.addEventListener('touchmove',  move,  { passive:false });
  canvas.addEventListener('touchend',   end,   { passive:false });

  document.addEventListener('message', handleMsg);
  window.addEventListener('message',   handleMsg);

  function handleMsg(e) {
    const msg = e.data;
    if (msg === 'limpiar') {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    } else if (msg === 'exportar') {
      // Exporta SOLO el canvas de trazos (sin la línea guía)
      const png = canvas.toDataURL('image/png');
      window.ReactNativeWebView.postMessage(JSON.stringify({ tipo:'firma', data: png }));
    }
  }
</script>
</body>
</html>
`;

// ─────────────────────────────────────────────────────────────────────────────

export default function FirmaTab({ firma, onChange }) {
  const webviewRef = useRef(null);

  const limpiar = useCallback(() => {
    webviewRef.current?.injectJavaScript("document.dispatchEvent(new MessageEvent('message',{data:'limpiar'}));true;");
    onChange(null);
  }, [onChange]);

  const guardar = useCallback(() => {
    webviewRef.current?.injectJavaScript("document.dispatchEvent(new MessageEvent('message',{data:'exportar'}));true;");
  }, []);

  const onMessage = useCallback((event) => {
    try {
      const { tipo, data } = JSON.parse(event.nativeEvent.data);
      if (tipo === 'firma') {
        onChange(data); // base64 PNG (data:image/png;base64,...)
      }
    } catch { /* ignorar */ }
  }, [onChange]);

  return (
    <View style={styles.container}>
      <Text style={styles.instruccion}>
        Firme en el recuadro con su dedo
      </Text>

      <View style={styles.canvasWrap}>
        <WebView
          ref={webviewRef}
          source={{ html: HTML_FIRMA }}
          style={styles.webview}
          scrollEnabled={false}
          onMessage={onMessage}
          originWhitelist={['*']}
          javaScriptEnabled
          // Evitar rebote en iOS
          bounces={false}
          overScrollMode="never"
        />
      </View>

      {firma && (
        <View style={styles.okRow}>
          <Text style={styles.okTxt}>✅ Firma capturada</Text>
        </View>
      )}

      <View style={styles.btnRow}>
        <TouchableOpacity style={styles.btnLimpiar} onPress={limpiar}>
          <Text style={styles.btnLimpiarTxt}>🗑  Limpiar</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.btnGuardar} onPress={guardar}>
          <Text style={styles.btnGuardarTxt}>✔  Usar esta firma</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    padding: 12,
  },
  instruccion: {
    textAlign: 'center',
    color: '#555',
    fontSize: 13,
    marginBottom: 8,
  },
  canvasWrap: {
    flex: 1,
    borderRadius: 14,
    overflow: 'hidden',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 4,
  },
  webview: {
    flex: 1,
    backgroundColor: '#fff',
  },
  okRow: {
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 2,
  },
  okTxt: {
    color: '#2E7D32',
    fontWeight: 'bold',
    fontSize: 13,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  btnLimpiar: {
    flex: 1,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fca5a5',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  btnLimpiarTxt: {
    color: '#b91c1c',
    fontWeight: 'bold',
    fontSize: 14,
  },
  btnGuardar: {
    flex: 2,
    backgroundColor: '#2E7D32',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  btnGuardarTxt: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
  },
});
