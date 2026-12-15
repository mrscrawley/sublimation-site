/* Вращение в ассортименте. Ролик H.264: сверху цвет, снизу маска прозрачности, собирает их видеочип.
   Одновременно живёт один ролик и только пока витрина на экране. Не запустился - остаётся обычное фото.
   ?foto в адресе выключает вращение - для сравнения */
window.Spin = (() => {
  const vit = document.getElementById('vitrine'), box = vit && vit.querySelector('.vimg');
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, save = navigator.connection && navigator.connection.saveData;
  if (!box || calm || save || /[?&]foto/.test(location.search)) return null;
  const cv = document.createElement('canvas'), S = 736; cv.width = cv.height = S; cv.className = 'spin';
  const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 u;void main(){u=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}'));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, 'precision mediump float;varying vec2 u;uniform sampler2D t;void main(){float a=texture2D(t,vec2(u.x,.5+u.y*.5)).r;a=clamp((a-.04)/.92,0.,1.);vec3 c=texture2D(t,vec2(u.x,u.y*.5)).rgb;gl_FragColor=vec4(c*a,a);}'));
  gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const l = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
  const v = document.createElement('video'); v.muted = v.defaultMuted = v.playsInline = v.loop = true; v.preload = 'auto';
  v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
  box.appendChild(cv); box.classList.add('spinnable');
  let key = null, seen = false, wait = 0, turn = 0, lost = false, born = 0;
  cv.addEventListener('webglcontextlost', () => { lost = true; off(); });
  const off = () => { cv.classList.remove('on'); box.classList.remove('spinning'); };
  const next = v.requestVideoFrameCallback ? f => v.requestVideoFrameCallback(f) : f => requestAnimationFrame(f);
  function loop(t) {
    if (t !== turn || lost) return;
    if (v.readyState >= 2) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!cv.classList.contains('on')) { cv.classList.add('on'); box.classList.add('spinning'); }
    }
    next(() => loop(t));
  }
  /* ролик забираем целиком и с высоким приоритетом, чтобы он не стоял в очереди за кадрами соседних секций */
  const got = {}; let ctl = null;
  const clip = k => {
    if (got[k]) return Promise.resolve(got[k]);
    if (ctl) ctl.abort(); ctl = new AbortController();
    return fetch(`media/spin/${k}.mp4?v=3`, { priority: 'high', signal: ctl.signal }).then(r => { if (!r.ok) throw 0; return r.blob(); }).then(b => got[k] = URL.createObjectURL(b));
  };
  function start() {
    clearTimeout(wait); turn++; v.pause(); off();
    if (!seen || !key || lost) return;
    const t = turn, k = key;
    /* ролик берём, только если на вкусе задержались: при быстром листании ничего не грузится.
       Первый кадр ролика = фото, поэтому подмена мгновенная; ждём, пока фото доедет до полного размера */
    wait = setTimeout(() => {
      const go = () => { if (t !== turn) return; const p = v.play(); (p || Promise.resolve()).then(() => next(() => loop(t))).catch(() => {}); };
      const ready = () => { if (t === turn) wait = setTimeout(go, Math.max(0, born + 1250 - performance.now())); };
      clip(k).then(u => {
        if (t !== turn) return;
        if (v.src !== u) v.src = u; else v.currentTime = 0;
        if (v.readyState >= 3 && !v.seeking) ready(); else v.addEventListener('canplay', ready, { once: true });
      }).catch(() => {});
    }, 450);
  }
  new IntersectionObserver(e => { const s = e[e.length - 1].isIntersecting; if (s !== seen) { seen = s; start(); } }, { threshold: .35 }).observe(box);
  document.addEventListener('visibilitychange', () => { if (document.hidden) v.pause(); else if (seen) start(); });
  return { show(k) { key = k; born = performance.now(); start(); }, el: cv };
})();
