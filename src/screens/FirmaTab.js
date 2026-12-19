import React, { useRef, useCallback } from 'react';
import {
  View, TouchableOpacity, StyleSheet, Platform,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { Text } from '../components/AppText';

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
    border:2px dashed #9ca3af;
    border-radius:12px;
    overflow:hidden;
    background:#fff;
  }
  #canvas {
    display:block;
    cursor:crosshair;
    touch-action:none;
  }
</style>
</head>
<body>
<div id="wrap">
  <canvas id="canvas"></canvas>
</div>

<script>
  const canvas = document.getElementById('canvas');
  const ctx    = canvas.getContext('2d');
  const wrap   = document.getElementById('wrap');

  // Guardamos todos los trazos para poder re-dibujarlos sin la guía al exportar
  let trazos   = [];   // [{pts:[{x,y},...]}]
  let trazoActual = null;

  function dibujarGuia() {
    const W = canvas.width, H = canvas.height;
    const guiaY = Math.round(H * 0.50);

    ctx.save();
    // Línea guía
    ctx.beginPath();
    ctx.moveTo(W * 0.06, guiaY);
    ctx.lineTo(W * 0.94, guiaY);
    ctx.strokeStyle = '#b0b0b0';
    ctx.lineWidth   = 1.5;
    ctx.stroke();
    // Etiqueta
    ctx.font      = '13px sans-serif';
    ctx.fillStyle = '#b0b0b0';
    ctx.fillText('Firme aquí ↓', W * 0.06, guiaY - 6);
    ctx.restore();
  }

  function redibujarTodo() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    dibujarGuia();
    ctx.strokeStyle = '#0B1020';
    ctx.lineWidth   = 2.5;
    ctx.lineCap     = 'round';
    ctx.lineJoin    = 'round';
    for (const t of trazos) {
      if (t.pts.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(t.pts[0].x, t.pts[0].y);
      for (let i = 1; i < t.pts.length; i++) ctx.lineTo(t.pts[i].x, t.pts[i].y);
      ctx.stroke();
    }
  }

  function resize() {
    const W = window.innerWidth  - 32;
    const H = window.innerHeight - 24;
    canvas.width  = W;
    canvas.height = H;
    wrap.style.width  = W + 'px';
    wrap.style.height = H + 'px';
    redibujarTodo();
  }
  resize();
  window.addEventListener('resize', resize);

  function getPos(e) {
    const r   = canvas.getBoundingClientRect();
    const src = e.touches ? e.touches[0] : e;
    return { x: src.clientX - r.left, y: src.clientY - r.top };
  }

  let drawing = false;

  function start(e) {
    e.preventDefault();
    drawing = true;
    const p = getPos(e);
    trazoActual = { pts: [p] };
    ctx.strokeStyle = '#0B1020';
    ctx.lineWidth   = 2.5;
    ctx.lineCap     = 'round';
    ctx.lineJoin    = 'round';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  }
  function move(e) {
    e.preventDefault();
    if (!drawing || !trazoActual) return;
    const p = getPos(e);
    trazoActual.pts.push(p);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
  function end(e) {
    e.preventDefault();
    if (trazoActual) { trazos.push(trazoActual); trazoActual = null; }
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
      trazos = [];
      trazoActual = null;
      redibujarTodo();
    } else if (msg === 'exportar') {
      // Crear canvas temporal SOLO con trazos (sin línea guía) para el PDF
      const off    = document.createElement('canvas');
      off.width    = canvas.width;
      off.height   = canvas.height;
      const offCtx = off.getContext('2d');
      offCtx.strokeStyle = '#0B1020';
      offCtx.lineWidth   = 2.5;
      offCtx.lineCap     = 'round';
      offCtx.lineJoin    = 'round';
      for (const t of trazos) {
        if (t.pts.length < 2) continue;
        offCtx.beginPath();
        offCtx.moveTo(t.pts[0].x, t.pts[0].y);
        for (let i = 1; i < t.pts.length; i++) offCtx.lineTo(t.pts[i].x, t.pts[i].y);
        offCtx.stroke();
      }
      const png = off.toDataURL('image/png');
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
