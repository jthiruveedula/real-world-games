// Thin host, shared by every game: load the Blood module, hand it input, replay its draw list on WebGL 2.
// No game rules, camera maths or physics live here.
(async () => {
  const canvas = document.getElementById('view');
  const fail = (m) => { const e = document.getElementById('error'); e.textContent = m; e.hidden = false; };
  const gl = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' });
  if (!gl) return fail('This game needs WebGL 2.');

  const bytes = Uint8Array.from(atob(document.getElementById('wasm').textContent.trim()), (c) => c.charCodeAt(0));
  document.getElementById('kb').textContent = (bytes.length / 1024).toFixed(1);
  const { instance } = await WebAssembly.instantiate(bytes, {});
  const x = instance.exports;
  if (x.__wasm_call_ctors) x.__wasm_call_ctors();

  const alloc = (n) => x.blood_alloc(n, 16) >>> 0;
  const scratch = alloc(65536);
  const text = (len) => new TextDecoder().decode(new Uint8Array(x.memory.buffer, scratch, len));
  const game = x.sim_init(2027);

  // A game that can carry on where the child left off gives one number to keep. Storage may be
  // blocked or full; the game then starts from the beginning, as before.
  const keptAs = 'real-world-games:' + text(x.sim_title(scratch, 65536));
  let kept = 0;
  if (x.sim_progress) {
    try { kept = Number(localStorage.getItem(keptAs)) || 0; } catch {}
    if (kept) x.sim_restore(game, kept);
  }
  const keep = () => {
    const now = x.sim_progress(game);
    if (now === kept) return;
    kept = now;
    try { localStorage.setItem(keptAs, String(now)); } catch {}
  };

  const compile = (prog, stage) => {
    const s = gl.createShader(stage ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER);
    gl.shaderSource(s, text(x.sim_shader(prog, stage, scratch, 65536)).trim().replace(/^ +/gm, ''));
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('shader ' + prog + ':' + stage + ' ' + gl.getShaderInfoLog(s));
    return s;
  };
  const names = text(x.sim_uniforms(scratch, 65536)).split(' ');
  const programs = [];
  for (let i = 0; i < x.sim_program_count(); i++) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(i, 0));
    gl.attachShader(p, compile(i, 1));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link ' + i + ' ' + gl.getProgramInfoLog(p));
    programs.push({ p, at: names.map((n) => gl.getUniformLocation(p, n)) });
  }

  const meshes = [];
  for (let i = 0; i < x.sim_mesh_count(game); i++) {
    const len = x.sim_mesh(game, i, scratch, 0);
    const at = alloc(len * 4 || 4);
    x.sim_mesh(game, i, at, len);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(x.memory.buffer, at, len), gl.STATIC_DRAW);
    for (let a = 0; a < 4; a++) {
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 48, a * 12);
    }
    meshes.push({ vao, count: len / 12 });
    x.blood_free(at, len * 4 || 4, 16);
  }
  gl.bindVertexArray(null);

  // The sky map Blood prefiltered, one mip level per roughness step, on unit 1.
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  let levels = 0;
  for (let len; (len = x.sim_env(levels, scratch, 0)); levels++) {
    const at = alloc(len * 4);
    x.sim_env(levels, at, len);
    const w = Math.sqrt(len * 2 / 3);
    gl.texImage2D(gl.TEXTURE_2D, levels, gl.RGB16F, w, w / 2, 0, gl.RGB, gl.FLOAT, new Float32Array(x.memory.buffer, at, len));
    x.blood_free(at, len * 4, 16);
  }
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, levels - 1);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.activeTexture(gl.TEXTURE0);

  // Sound: Blood makes the samples and the mix; the host only plays them.
  // Audio may not start until the player has done something, and stops while the tab is hidden.
  const mute = document.getElementById('mute'), mixAt = alloc(256);
  let audio = null, tapped = false;
  const wake = () => {
    if (audio) { if (!document.hidden && audio.ctx.state !== 'running') audio.ctx.resume(); return; }
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    const ctx = new Context();
    x.sim_sound_info(scratch, 64);
    const [count, rate, ...loops] = new Float32Array(x.memory.buffer, scratch, 64);
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    const voices = [];
    for (let id = 0; id < count; id++) {
      const len = x.sim_sound(id, scratch, 0);
      const at = alloc(len * 4);
      x.sim_sound(id, at, len);
      const buffer = ctx.createBuffer(1, len, rate);
      buffer.copyToChannel(new Float32Array(x.memory.buffer, at, len), 0);
      x.blood_free(at, len * 4, 16);
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(master);
      const voice = { buffer, gain, source: null };
      if (loops[id]) {
        voice.source = ctx.createBufferSource();
        voice.source.buffer = buffer;
        voice.source.loop = true;
        voice.source.connect(gain);
        voice.source.start();
      }
      voices.push(voice);
    }
    audio = window.sim.audio = { ctx, master, voices };
  };
  const hear = () => {
    const n = x.sim_mix(game, mixAt, 64);
    if (!audio || !n) return;
    const mix = new Float32Array(x.memory.buffer, mixAt, n), now = audio.ctx.currentTime;
    audio.master.gain.setTargetAtTime(mix[0], now, 0.02);
    // After the voices come the start flags, one for each one-shot voice in id order.
    let flag = 1 + audio.voices.length * 2;
    audio.voices.forEach((v, i) => {
      v.gain.gain.setTargetAtTime(mix[1 + i * 2], now, 0.05);
      if (v.source) v.source.playbackRate.setTargetAtTime(mix[2 + i * 2], now, 0.05);
      else if (mix[flag++]) {
        const once = audio.ctx.createBufferSource();
        once.buffer = v.buffer;
        once.connect(v.gain);
        once.start();
      }
    });
  };
  for (const t of ['keydown', 'pointerdown', 'pointerup']) addEventListener(t, wake, true);
  // The button presses the mute key for one frame; Blood decides what that does.
  mute.addEventListener('pointerdown', (e) => e.preventDefault());
  mute.addEventListener('click', () => { wake(); tapped = true; });

  const keys = new Set();
  const pointers = new Map();
  // Released since the last frame: kept until one frame has read them, so a quick tap counts.
  const lifted = new Set(), released = new Set();
  let touch = matchMedia('(pointer: coarse)').matches;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const block = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);
  const ARROWS = { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 };
  const keyOf = (e) => ARROWS[e.code] || ARROWS[e.key] || e.keyCode;
  addEventListener('keydown', (e) => { if (e.metaKey) return; released.delete(keyOf(e)); keys.add(keyOf(e)); if (block.has(e.code)) e.preventDefault(); });
  // macOS drops the keyup of anything held with Cmd, so letting go of Cmd lets go of everything.
  addEventListener('keyup', (e) => { if (e.key === 'Meta') keys.clear(); else released.add(keyOf(e)); });
  addEventListener('blur', () => { keys.clear(); pointers.clear(); });
  const put = (e) => { lifted.delete(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]); if (e.pointerType === 'touch') touch = true; };
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); put(e); });
  canvas.addEventListener('pointermove', (e) => { if (pointers.has(e.pointerId)) put(e); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(t, (e) => { if (pointers.has(e.pointerId)) lifted.add(e.pointerId); });
  addEventListener('contextmenu', (e) => e.preventDefault());

  const INPUT = 32, OUT = 32768;
  const inAt = alloc(INPUT * 4), outAt = alloc(OUT * 4);
  const cullFace = [null, gl.BACK, gl.FRONT];

  // Depth-only texture with hardware comparison, left bound on unit 0.
  const depthTarget = (size) => {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
    for (const [k, v] of [['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE'], ['COMPARE_MODE', 'COMPARE_REF_TO_TEXTURE']]) {
      gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]);
    }
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
    return fb;
  };
  let shadow = null;

  // Offscreen colour picture with depth, sampled on the texture unit of the same number.
  // A multisampled one is drawn into its own buffer and copied to the texture afterwards.
  const pictures = [];
  let pending = null;
  const settle = () => {
    if (!pending) return;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, pending.draw);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, pending.fb);
    gl.blitFramebuffer(0, 0, pending.w, pending.h, 0, 0, pending.w, pending.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    pending = null;
  };
  const picture = (unit, w, h, wanted) => {
    let t = pictures[unit];
    if (!t) t = pictures[unit] = { fb: gl.createFramebuffer(), tex: gl.createTexture(), depth: gl.createRenderbuffer() };
    if (t.w !== w || t.h !== h) {
      t.w = w;
      t.h = h;
      const samples = Math.min(wanted, gl.getParameter(gl.MAX_SAMPLES));
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const [k, v] of [['MIN_FILTER', 'LINEAR'], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) {
        gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_' + k], gl[v]);
      }
      gl.activeTexture(gl.TEXTURE0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
      gl.bindRenderbuffer(gl.RENDERBUFFER, t.depth);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h);
      if (samples) {
        t.colour = t.colour || gl.createRenderbuffer();
        t.draw = t.draw || gl.createFramebuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, t.colour);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA8, w, h);
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.draw);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, t.colour);
      }
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, t.depth);
    }
    if (!t.draw) return t.fb;
    pending = t;
    return t.draw;
  };

  const replay = (f) => {
    let i = 0, prog = null;
    while (i < f.length) {
      const op = f[i++];
      if (op === 1) {
        const target = f[i++], w = f[i++], h = f[i++], samples = f[i++];
        settle();
        if (target === 1) {
          shadow = shadow || depthTarget(w);
          gl.bindFramebuffer(gl.FRAMEBUFFER, shadow);
          gl.viewport(0, 0, w, h);
        } else if (target > 1) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, picture(target, w, h, samples));
          gl.viewport(0, 0, w, h);
        } else {
          gl.bindFramebuffer(gl.FRAMEBUFFER, null);
          gl.viewport(0, 0, canvas.width, canvas.height);
        }
        gl.depthMask(true);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      } else if (op === 2) {
        prog = programs[f[i++]];
        gl.useProgram(prog.p);
      } else if (op === 3) {
        const at = prog.at[f[i++]], kind = f[i++], count = f[i++], n = (kind || 1) * count;
        const v = f.subarray(i, i + n);
        i += n;
        if (kind === 0) gl.uniform1i(at, v[0]);
        else if (kind === 16) gl.uniformMatrix4fv(at, false, v);
        else gl['uniform' + kind + 'fv'](at, v);
      } else if (op === 4) {
        const m = meshes[f[i++]];
        gl.bindVertexArray(m.vao);
        gl.drawArrays(gl.TRIANGLES, 0, m.count);
      } else if (op === 5) {
        const depth = f[i++], write = f[i++], blend = f[i++], cull = f[i++];
        depth ? gl.enable(gl.DEPTH_TEST) : gl.disable(gl.DEPTH_TEST);
        gl.depthMask(!!write);
        blend ? gl.enable(gl.BLEND) : gl.disable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, blend === 2 ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
        cull ? (gl.enable(gl.CULL_FACE), gl.cullFace(cullFace[cull])) : gl.disable(gl.CULL_FACE);
      } else break;
    }
  };

  const hud = document.getElementById('hud'), textAt = alloc(256), decoder = new TextDecoder();
  // A game with buttons of its own says where their words go; Blood draws the discs under them.
  const labels = document.getElementById('labels'), panel = document.getElementById('panel');
  const labelAt = x.sim_labels ? alloc(2048) : 0;
  const label = (w, h) => {
    const n = x.sim_labels(game, w, h, labelAt, 2048);
    const lines = decoder.decode(new Uint8Array(x.memory.buffer, labelAt, n)).split('\n').filter(Boolean);
    while (labels.children.length > lines.length) labels.lastChild.remove();
    while (labels.children.length < lines.length) labels.appendChild(document.createElement('span'));
    // The text panel stops short of any button in the top right.
    let edge = w;
    lines.forEach((line, i) => {
      const [bx, by, r, ...words] = line.split('\t');
      const span = labels.children[i];
      span.style.left = Number(bx) + 'px';
      span.style.top = Number(by) + 'px';
      if (span.textContent !== words.join(' ')) span.textContent = words.join(' ');
      if (Number(bx) > w / 2 && Number(by) < h / 3) edge = Math.min(edge, bx - r);
    });
    panel.style.maxWidth = edge < w ? edge - 20 + 'px' : '';
  };
  let hudAt = 0;
  const stats = { fps: 0, frames: 0, since: performance.now(), cpu: 0, tris: 0, drawn: 0 };
  window.sim = { stats, x, game };
  let last = 0, running = 0;

  const frame = (now) => {
    running = requestAnimationFrame(frame);
    const dt = last ? (now - last) / 1000 : 0;
    last = now;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    }
    const t0 = performance.now();
    const input = new Float32Array(x.memory.buffer, inAt, INPUT);
    input.fill(0);
    const down = tapped ? [77, ...keys] : [...keys];
    tapped = false;
    input.set([dt, w, h, touch ? 1 : 0, Math.min(down.length, 8)]);
    input.set(down.slice(0, 8), 5);
    input[13] = calm.matches ? 1 : 0;
    input.set([canvas.width, canvas.height], 30);
    input[14] = Math.min(pointers.size, 5);
    let p = 15;
    for (const [id, at] of [...pointers].slice(0, 5)) { input.set([id, at[0], at[1]], p); p += 3; }
    for (const id of lifted) pointers.delete(id);
    for (const code of released) keys.delete(code);
    lifted.clear();
    released.clear();
    let used = 0;
    try {
      used = x.sim_frame(game, inAt, INPUT, outAt, OUT);
    } catch (err) {
      cancelAnimationFrame(running);
      fail('The game stopped: ' + err.message);
      return;
    }
    replay(new Float32Array(x.memory.buffer, outAt, used));
    hear();
    stats.cpu += (performance.now() - t0 - stats.cpu) * 0.05;
    stats.frames++;
    if (now - hudAt >= 100) {
      hudAt = now;
      const n = x.sim_hud(game, touch ? 1 : 0, textAt, 256);
      hud.textContent = decoder.decode(new Uint8Array(x.memory.buffer, textAt, n));
      const m = x.sim_sound_label(game, textAt, 256);
      mute.textContent = decoder.decode(new Uint8Array(x.memory.buffer, textAt, m));
      if (x.sim_labels) label(w, h);
      if (x.sim_progress) keep();
    }
    if (now - stats.since >= 1000) {
      stats.fps = (stats.frames * 1000) / (now - stats.since);
      stats.frames = 0;
      stats.since = now;
      x.sim_stats(game, scratch, 8);
      const s = new Float32Array(x.memory.buffer, scratch, 8);
      stats.tris = s[0];
      stats.drawn = s[1];
    }
  };

  const start = () => { last = 0; stats.frames = 0; stats.since = performance.now(); running = requestAnimationFrame(frame); };
  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(running);
    keys.clear();
    pointers.clear();
    if (document.hidden) { if (audio) audio.ctx.suspend(); return; }
    if (audio) audio.ctx.resume();
    start();
  });
  start();
})().catch((err) => {
  const e = document.getElementById('error');
  e.textContent = String(err.message || err);
  e.hidden = false;
});
