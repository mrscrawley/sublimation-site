/* Взрыв ягоды на кнопке заявки: настоящая съёмка с вырезанным фоном.
   Ролик H.264: сверху цвет, снизу маска прозрачности, собирает их видеочип. Первый кадр = малина на кнопке.
   Не загрузился или не запустился - play() возвращает false, и кнопка просто исчезает с облачком из app.js */
window.Burst = (() => {
  const B = window.BST, calm = matchMedia('(prefers-reduced-motion:reduce)').matches, btn = document.getElementById('berryBtn');
  if (!B || !btn || calm) return null;
  const v = document.createElement('video'); v.muted = v.defaultMuted = v.playsInline = true; v.preload = 'auto';
  v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
  let cv = null, box = null, gl = null, ready = false, asked = false;
  function build() {
    cv = document.createElement('canvas'); cv.width = cv.height = B.s; box = document.createElement('div'); box.className = 'burst-v'; box.appendChild(cv);
    gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
    if (!gl) return false;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p;varying vec2 u;void main(){u=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}'));
    /* к краям кадра куски тают, чтобы рамка ролика нигде не читалась */
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, 'precision mediump float;varying vec2 u;uniform sampler2D t;void main(){float a=texture2D(t,vec2(u.x,.5+u.y*.5)).r;a=clamp((a-.04)/.92,0.,1.);a*=1.-smoothstep(.80,.99,length(u-.5)*2.);vec3 c=texture2D(t,vec2(u.x,u.y*.5)).rgb;gl_FragColor=vec4(c*a,a);}'));
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return false;
    gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const l = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(([k, x]) => gl.texParameteri(gl.TEXTURE_2D, k, x));
    return true;
  }
  /* ролик берём заранее, на подходе к секции, чтобы по нажатию он стартовал без ожидания */
  const warm = () => { if (asked) return; asked = true; fetch(B.src).then(r => { if (!r.ok) throw 0; return r.blob(); }).then(b => { v.addEventListener('canplay', () => { ready = true; }, { once: true }); v.src = URL.createObjectURL(b); v.load(); }).catch(() => { asked = false; }); };
  const io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { io.disconnect(); warm(); } }, { rootMargin: '150% 0px' }); io.observe(btn);
  const next = v.requestVideoFrameCallback ? f => v.requestVideoFrameCallback(f) : f => requestAnimationFrame(f);
  return {
    /* img - ягода на кнопке; onStart - первый кадр уже на экране, кнопку можно убирать */
    play(img, onStart) {
      warm(); if (!ready || (!gl && !build()) || gl.isContextLost()) return false;
      const b = img.parentElement.getBoundingClientRect(), size = b.width / B.k;
      /* обёртка во всю ширину страницы обрезает ролик по бокам: на телефоне он шире экрана */
      box.style.cssText = `height:${size}px;top:${b.top + b.height / 2 - size / 2 + scrollY}px`;
      cv.style.cssText = `width:${size}px;height:${size}px;left:${b.left + b.width / 2 - size / 2}px`;
      /* ягода на кнопке покачивается и наклоняется под курсором: ролик стартует ровно из той же позы */
      const cs = getComputedStyle(img); ['transform', 'translate', 'rotate', 'filter'].forEach(k => { cv.style[k] = cs[k]; });
      let on = false, over = false;
      const end = () => { if (over) return; over = true; v.pause(); box.remove(); };
      const start = () => { if (!on) { on = true; onStart(); } };
      const draw = () => {
        if (over) return;
        if (v.readyState >= 2) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, v); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); if (!on) { document.body.appendChild(box); start(); } }
        next(draw);
      };
      v.currentTime = 0; v.onended = end;
      v.play().then(() => next(draw)).catch(() => { start(); end(); });
      setTimeout(start, 350); setTimeout(end, B.t * 1000 + 1500);
      return true;
    }
  };
})();
