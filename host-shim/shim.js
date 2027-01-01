// Thin host, shared by every game: load the Blood module, hand it input, replay its draw list on WebGL 2.
// No game rules, camera maths or physics live here.
(async () => {
  const canvas = document.getElementById('view');
  const fail = (m) => { const e = document.getElementById('error'); e.textContent = m; e.hidden = false; };
  const gl = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' });
  if (!gl) return fail('This game cannot draw here. Please try a newer phone, tablet or browser (WebGL 2).');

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
  const programs = [], meshes = [];
  // Everything the graphics card holds. Built at the start, and again if the browser takes the
  // card away and gives it back.
  const build = () => {
    programs.length = meshes.length = 0;
    for (let i = 0; i < x.sim_program_count(); i++) {
      const p = gl.createProgram();
      gl.attachShader(p, compile(i, 0));
      gl.attachShader(p, compile(i, 1));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link ' + i + ' ' + gl.getProgramInfoLog(p));
      programs.push({ p, at: names.map((n) => gl.getUniformLocation(p, n)) });
    }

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
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, Math.max(levels - 1, 0));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.activeTexture(gl.TEXTURE0);
  };
  build();

  // Sound: Blood makes the samples and the mix; the host only plays them.
  // Audio may not start until the player has done something, and stops while the tab is hidden.
  const mute = document.getElementById('mute'), mixAt = alloc(256);
  // Worked out now, while the page is still loading: on a first touch it would stop the game.
  x.sim_sound_info(scratch, 64);
  const [count, rate, ...loops] = new Float32Array(x.memory.buffer, scratch, 64);
  const samples = [];
  for (let id = 0; id < count; id++) {
    const len = x.sim_sound(id, scratch, 0);
    const at = alloc(len * 4);
    x.sim_sound(id, at, len);
    samples.push(new Float32Array(x.memory.buffer, at, len).slice());
    x.blood_free(at, len * 4, 16);
  }
  let audio = null, tapped = false, gestured = false;
  const wake = () => {
    gestured = true;
    if (audio) { if (!document.hidden && audio.ctx.state !== 'running') audio.ctx.resume(); return; }
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    const ctx = new Context();
    const master = ctx.createGain();
    master.gain.value = 0;
    // A soft limiter: untouched up to 0.8, rounded off below 1 above that, so voices that pile up
    // do not crackle. The curve spans -2..2, hence the halving on the way in.
    const half = ctx.createGain(), limit = ctx.createWaveShaper();
    half.gain.value = 0.5;
    limit.curve = Float32Array.from({ length: 2049 }, (_, i) => {
      const v = (i - 1024) / 512, over = Math.abs(v) - 0.8;
      return over > 0 ? Math.sign(v) * (0.8 + 0.2 * Math.tanh(over / 0.2)) : v;
    });
    master.connect(half);
    half.connect(limit);
    limit.connect(ctx.destination);
    const voices = [];
    for (let id = 0; id < count; id++) {
      const buffer = ctx.createBuffer(1, samples[id].length, rate);
      buffer.copyToChannel(samples[id], 0);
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
    samples.length = 0;
    audio = window.sim.audio = { ctx, master, voices };
  };
  // The browser throws on a number that is not one, which would stop the game. Quiet is better.
  const finite = (v, or) => (Number.isFinite(v) ? v : or);
  // Only a change is sent on: one order a frame for every voice is work and rubbish for nothing.
  const sentTo = new WeakMap();
  const glide = (param, v, now, over) => {
    if (sentTo.get(param) === v) return;
    sentTo.set(param, v);
    param.setTargetAtTime(v, now, over);
  };
  const hear = () => {
    const n = x.sim_mix(game, mixAt, 64);
    if (!audio || !n) return;
    const mix = views().mix, now = audio.ctx.currentTime;
    glide(audio.master.gain, finite(mix[0], 0), now, 0.02);
    // After the voices come the start flags, one for each one-shot voice in id order.
    let flag = 1 + audio.voices.length * 2;
    audio.voices.forEach((v, i) => {
      const rate = mix[2 + i * 2];
      glide(v.gain.gain, finite(mix[1 + i * 2], 0), now, 0.05);
      if (v.source) glide(v.source.playbackRate, finite(rate, 1), now, 0.05);
      else if (mix[flag++]) {
        // One copy of a one-shot at a time: starting it again fades the last one out quickly.
        // While the sound is held up (a phone call, say) this also stops them piling up.
        if (v.shot) {
          v.shot.level.gain.setTargetAtTime(0, now, 0.008);
          v.shot.source.stop(now + 0.05);
        }
        const source = audio.ctx.createBufferSource(), level = audio.ctx.createGain();
        source.buffer = v.buffer;
        // The pitch it starts at; a rate of nought would never finish, so that means ordinary.
        source.playbackRate.value = finite(rate, 1) > 0 ? finite(rate, 1) : 1;
        source.connect(level);
        level.connect(v.gain);
        source.start();
        v.shot = { source, level };
      }
    });
  };
  for (const t of ['keydown', 'pointerdown', 'pointerup']) addEventListener(t, wake, true);
  // The button presses the mute key for one frame; Blood decides what that does.
  mute.addEventListener('pointerdown', (e) => e.preventDefault());
  mute.addEventListener('click', () => { wake(); tapped = true; });

  // Vibration, for a game that asks for it. iPhones have no way for a page to vibrate, so there
  // is no button there and nothing happens. Nothing to do with the sound button.
  const shake = document.getElementById('shake'), buzzAt = x.sim_haptic ? alloc(64) : 0;
  const canBuzz = !!(x.sim_haptic && navigator.vibrate);
  const feel = () => {
    const n = x.sim_haptic(game, buzzAt, 16);
    // Browsers refuse to vibrate before the player has touched the page.
    if (!n || !canBuzz || !buzzing.on || document.hidden || !(navigator.userActivation ? navigator.userActivation.hasBeenActive : gestured)) return;
    navigator.vibrate(Array.from(new Float32Array(x.memory.buffer, buzzAt, Math.min(n, 16))));
  };

  const keys = new Set();
  const pointers = new Map();
  // Released since the last frame: kept until one frame has read them, so a quick tap counts.
  const lifted = new Set(), released = new Set();
  let touch = matchMedia('(pointer: coarse)').matches;
  // What was used last, for the games that hide their touch controls from keys and pads.
  let finger = touch;
  // Nobody may have been holding the tablet since the last frame.
  let away = false;
  // The finger numbers the game saw last frame.
  const sent = new Set();
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const block = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);
  const ARROWS = { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 };
  const driving = new Set([32, 37, 38, 39, 40, 65, 68, 83, 87]);
  // WASD by where the key is, so they sit together on any layout.
  const PLACES = { KeyW: 87, KeyA: 65, KeyS: 83, KeyD: 68 };
  const keyOf = (e) => ARROWS[e.code] || PLACES[e.code] || ARROWS[e.key] || e.keyCode;
  addEventListener('keydown', (e) => { if (e.metaKey || ((e.code === 'Space' || e.code === 'Enter') && e.target.tagName === 'BUTTON')) return; released.delete(keyOf(e)); keys.add(keyOf(e)); if (driving.has(keyOf(e))) finger = false; if (block.has(e.code)) e.preventDefault(); });
  // macOS drops the keyup of anything held with Cmd, so letting go of Cmd lets go of everything.
  addEventListener('keyup', (e) => { if (e.key === 'Meta') keys.clear(); else released.add(keyOf(e)); });
  addEventListener('blur', () => { keys.clear(); pointers.clear(); away = true; attend(); });
  // Each finger gets a small number of its own, as browsers' pointer ids can be negative or too
  // big for a float. A number is only given out again after a frame without it, so a new finger
  // is never taken for the one that just lifted.
  const number = () => {
    const used = new Set(sent);
    for (const at of pointers.values()) used.add(at[2]);
    let n = 1;
    while (used.has(n)) n++;
    return n;
  };
  const put = (e) => {
    const was = lifted.delete(e.pointerId) || e.type === 'pointerdown' ? null : pointers.get(e.pointerId);
    pointers.set(e.pointerId, [e.clientX - canvas.offsetLeft, e.clientY - canvas.offsetTop, was ? was[2] : number()]);
    finger = e.pointerType !== 'mouse';
    if (e.pointerType === 'touch') touch = true;
  };
  // Keys go to whichever page or frame has the focus. Take it at the start and on every press,
  // and where there is a mouse say when keys are going somewhere else.
  canvas.tabIndex = 0;
  canvas.style.outline = 'none';
  const mouse = matchMedia('(hover: hover) and (pointer: fine)');
  const note = document.getElementById('click-to-play');
  const attend = () => {
    const away = mouse.matches && !document.hasFocus();
    document.documentElement.dataset.keys = away ? 'away' : 'here';
    if (note) note.hidden = !away;
  };
  const grab = () => {
    if (window.focus) window.focus();
    canvas.focus({ preventScroll: true });
    attend();
  };
  addEventListener('focus', attend);
  grab();
  canvas.addEventListener('pointerdown', (e) => {
    grab();
    put(e);
    // Capture fails if the finger has already gone: then no lift will follow, so count it as a quick tap.
    try { canvas.setPointerCapture(e.pointerId); } catch { lifted.add(e.pointerId); }
  });
  canvas.addEventListener('pointermove', (e) => { if (pointers.has(e.pointerId)) put(e); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(t, (e) => { if (pointers.has(e.pointerId)) lifted.add(e.pointerId); });
  // Safari zooms on a pinch whatever the page says about touch.
  addEventListener('gesturestart', (e) => e.preventDefault());
  addEventListener('contextmenu', (e) => e.preventDefault());
  // Cross to move; A brake, B horn (H), Y camera (C), X and Start for Next and Again (Enter). The stick and the triggers go to the game
  // as they are, and also as keys after the others, for games that only read keys.
  // The browser is only asked once a controller has said it is there.
  let padded = false;
  addEventListener('gamepadconnected', () => { padded = true; });
  const buttons = [[0, 32], [1, 72], [2, 13], [3, 67], [9, 13], [12, 87], [13, 83], [14, 65], [15, 68]];
  // Stick across, stick down, right trigger, left trigger.
  const analog = [0, 0, 0, 0];
  // A pad has no finger for the buttons on screen: the bumpers pick one and X presses it.
  let spots = [], picked = -1, bumped = 0;
  // Back / Select is the shortcut past the bumpers: the game's Menu, Close or Reset button, held
  // where it was when pressed. A game with no buttons at all has only the R key to start over.
  let backed = null;
  const shortcut = () => {
    const i = [...labels.children].findIndex((span, j) => spots[j]?.[2] > 0 && /^(Menu|Close|Reset)$/.test(span.textContent));
    return i < 0 ? [] : [spots[i][0], spots[i][1], 99];
  };
  const mark = () => [...labels.children].forEach((span, i) => { span.style.outline = i === picked ? '3px solid #fff' : ''; });
  const pick = (bump, press, driving) => {
    const was = picked;
    if (bump && !bumped) {
      const round = spots.flatMap((s, i) => (s[2] > 0 ? [i] : []));
      if (round.length) {
        const at = round.indexOf(picked);
        picked = round[at < 0 ? (bump > 0 ? 0 : round.length - 1) : (at + bump + round.length) % round.length];
      }
    } else if (driving || !spots[picked]) picked = -1;
    bumped = bump;
    if (picked !== was) mark();
    if (press && picked >= 0) pointers.set('pad', [spots[picked][0], spots[picked][1], 99]);
    else pointers.delete('pad');
  };
  const AGAINST = { 65: [68, 39], 68: [65, 37], 87: [83, 40], 83: [87, 38] };
  const controller = () => {
    const pressed = new Set(), pushed = new Set();
    analog.fill(0);
    let bump = 0, press = false, back = false;
    const larger = (i, v = 0) => { if (Math.abs(v) > Math.abs(analog[i])) analog[i] = v; };
    for (const pad of navigator.getGamepads()) {
      if (!pad) continue;
      const [across = 0, down = 0] = pad.axes;
      bump += !!pad.buttons[5]?.pressed - !!pad.buttons[4]?.pressed;
      press ||= !!pad.buttons[2]?.pressed;
      back ||= !!pad.buttons[8]?.pressed;
      larger(0, across);
      larger(1, down);
      for (const [i, b, code] of [[2, 7, 87], [3, 6, 83]]) {
        const t = pad.buttons[b];
        if (!t) continue;
        larger(i, t.value === undefined ? +t.pressed : t.value);
        if (t.pressed) pushed.add(code);
      }
      for (const [b, code] of buttons) if (pad.buttons[b] && pad.buttons[b].pressed) pressed.add(code);
    }
    if (analog[0] < -0.4) pushed.add(65);
    if (analog[0] > 0.4) pushed.add(68);
    if (analog[1] < -0.4) pushed.add(87);
    if (analog[1] > 0.4) pushed.add(83);
    const driving = pushed.size > 0 || analog.some((v) => Math.abs(v) > 0.4) || [87, 83, 65, 68].some((c) => pressed.has(c));
    pick(Math.sign(bump), press, driving);
    backed = back ? backed || shortcut() : null;
    if (backed?.length) pointers.set('pad', backed);
    else if (backed && !spots.length) pressed.add(82);
    if (press && picked >= 0) pressed.delete(13);
    return [pressed, pushed];
  };

  // A choice the player makes with a button, kept between visits.
  const choice = (button, key, name, at) => {
    let on = at;
    try { on = (localStorage.getItem(key) || (at ? 'on' : 'off')) === 'on'; } catch {}
    const show = () => {
      button.textContent = name + (on ? ' on' : ' off');
      button.setAttribute('aria-pressed', on);
    };
    show();
    button.addEventListener('pointerdown', (e) => e.preventDefault());
    const set = () => {
      on = !on;
      try { localStorage.setItem(key, on ? 'on' : 'off'); } catch {}
      show();
      return on;
    };
    return { set, get on() { return on; } };
  };
  // Automatic gas, for the games with the kit's driving controls. On until someone says otherwise:
  // small children steer with one hand and forget the other.
  const easyButton = document.getElementById('easy');
  const easy = choice(easyButton, 'real-world-games:easy-drive', 'Easy drive', true);
  easyButton.addEventListener('click', () => easy.set());
  const buzzing = choice(shake, 'real-world-games:vibration', 'Vibration', true);
  shake.addEventListener('click', () => {
    gestured = true;
    // A small buzz to say it is on; zero stops whatever is going.
    const on = buzzing.set();
    if (canBuzz) navigator.vibrate(on ? 20 : 0);
  });

  // How a finger steers, for the games with the kit's driving controls: the slide, an on-screen
  // wheel, or tilting the device. Remembered across games and visits. The kit does the steering;
  // the host only says which, and passes on what the tilt sensor reads.
  const WAYS = ['slide', 'wheel', 'tilt'], STEERING = 'real-world-games:steering';
  const steerButton = document.getElementById('steer'), steerNote = document.getElementById('steer-note');
  const Orientation = x.sim_drive ? window.DeviceOrientationEvent : undefined;
  let way = 0;
  try { way = Math.max(0, WAYS.indexOf(localStorage.getItem(STEERING))); } catch {}
  // The last reading; `fresh` until a frame has seen it. `quiet` counts seconds without one, and
  // `silent` is a sensor that spoke and then stopped.
  let beta = 0, gamma = 0, fresh = false, heard = false, silent = false, quiet = 0, noteFor = 0;
  // iPhones and iPads say nothing until asked, and may only be asked from a tap.
  let mustAsk = !!Orientation && typeof Orientation.requestPermission === 'function';
  let asking = false, refused = false;
  const showWay = () => write(steerButton, 'Steer: ' + WAYS[way === 2 && silent ? 0 : way]);
  const steerBy = (n, keep) => {
    way = n;
    silent = false;
    quiet = 0;
    if (keep) try { localStorage.setItem(STEERING, WAYS[n]); } catch {}
    showWay();
  };
  const tell = (text) => {
    steerNote.textContent = text;
    steerNote.hidden = false;
    noteFor = 4;
  };
  const permit = () => {
    if (way !== 2 || !mustAsk || asking || refused) return;
    asking = true;
    // A refusal to be asked at all (not a tap, say) leaves the next tap to try again.
    Orientation.requestPermission().then((said) => {
      asking = false;
      quiet = 0;
      if (said === 'granted') { mustAsk = false; return; }
      refused = true;
      steerBy(0, true);
      tell('Tilt is not allowed. Slide to steer.');
    }, () => { asking = false; });
  };
  if (x.sim_drive) {
    addEventListener('deviceorientation', (e) => {
      if (e.beta === null || e.gamma === null) return;
      beta = e.beta;
      gamma = e.gamma;
      fresh = heard = true;
    });
    addEventListener('pointerup', permit);
    addEventListener('click', permit);
  }
  // Nothing to offer after a sensor that was allowed and never spoke.
  const canTilt = () => heard || (mustAsk && !refused);
  steerButton.addEventListener('pointerdown', (e) => e.preventDefault());
  steerButton.addEventListener('click', () => {
    let n = ((way === 2 && silent ? 0 : way) + 1) % 3;
    if (n === 2 && !canTilt()) n = 0;
    steerNote.hidden = true;
    steerBy(n, true);
    permit();
  });
  // Once a frame: never leave a player on a tilt sensor that has nothing to say.
  const tiltCheck = (dt) => {
    if (noteFor > 0 && (noteFor -= dt) <= 0) steerNote.hidden = true;
    if (fresh) {
      fresh = false;
      quiet = 0;
      if (silent) { silent = false; showWay(); }
      return;
    }
    if (way !== 2 || !finger || mustAsk) return;
    // A long frame is a pause, not a silent sensor.
    quiet += Math.min(dt, 0.1);
    if (!heard && quiet > 1.5) {
      steerBy(0, false);
      tell('No tilt on this device. Slide to steer.');
    } else if (heard && !silent && quiet > 3) {
      silent = true;
      showWay();
      tell('Tilt stopped. Slide to steer.');
    }
  };

  const INPUT = 45, OUT = 32768;
  const inAt = alloc(INPUT * 4), outAt = alloc(OUT * 4);
  const cullFace = [null, gl.BACK, gl.FRONT];
  const FLOATS = ['', 'uniform1fv', 'uniform2fv', 'uniform3fv', 'uniform4fv'];
  // Made again only when the module's memory has grown, so a frame leaves no rubbish behind.
  const held = {};
  const views = () => {
    const b = x.memory.buffer;
    if (held.buffer !== b) {
      held.buffer = b;
      held.input = new Float32Array(b, inAt, INPUT);
      held.out = new Float32Array(b, outAt, OUT);
      held.mix = new Float32Array(b, mixAt, 64);
    }
    return held;
  };

  // How hard to work: [most pixels per CSS pixel, most multisamples]. Slow frames move down the
  // list, a long calm spell moves back up. A rung climbed back to and then found too slow is not
  // tried again, so the picture cannot swing to and fro.
  const sharpest = Math.min(devicePixelRatio || 1, 2);
  const rungs = [[2, 4], [1.5, 4], [1.25, 4], [1, 4], [1, 0], [0.75, 0]]
    .filter(([r, s], i, all) => i === 0 || Math.min(r, sharpest) !== Math.min(all[i - 1][0], sharpest) || s !== all[i - 1][1]);
  const pace = { rung: 0, best: 0, worst: rungs.length - 1, time: 0, frames: 0, calm: 0, settle: true, climbed: new Set(), from: null };
  // A slow device starts where it ended last time, not with a slow first quarter of a minute.
  // It climbs back as usual if it turns out to have time to spare.
  const detailKept = 'real-world-games:detail';
  let keptRung = 0;
  try { keptRung = Math.min(Math.max(Math.round(+localStorage.getItem(detailKept)) || 0, 0), rungs.length - 1); } catch {}
  pace.rung = keptRung;
  const keepDetail = () => {
    if (pace.rung === keptRung) return;
    keptRung = pace.rung;
    try { localStorage.setItem(detailKept, keptRung); } catch {}
  };
  const measure = (dt) => {
    // A long gap is a stall or a pause, and says nothing about the drawing.
    if (dt <= 0 || dt > 0.5) return;
    pace.time += dt;
    pace.frames++;
    if (pace.time < 2) return;
    const each = pace.time / pace.frames, was = pace.rung;
    pace.time = pace.frames = 0;
    // The first stretch after a start or a change is not typical.
    if (pace.settle) { pace.settle = false; return; }
    if (each > 1 / 45) {
      pace.calm = 0;
      pace.from = pace.from || { rung: pace.rung, each };
      if (pace.climbed.has(pace.rung)) {
        pace.best = ++pace.rung;
      } else if (pace.rung - pace.from.rung >= 2 && each > pace.from.each * 0.9) {
        // Fewer pixels bought nothing (a battery saver holding 30 a second, or a slow processor):
        // put them back and leave them.
        pace.rung = pace.worst = pace.from.rung;
        pace.from = null;
        keepDetail();
      } else if (pace.rung < pace.worst) {
        pace.rung++;
      }
    } else {
      keepDetail();
      pace.from = null;
      pace.calm = each < 1 / 55 && pace.rung > pace.best ? pace.calm + 1 : 0;
    }
    if (pace.calm >= 5) {
      pace.calm = 0;
      pace.climbed.add(--pace.rung);
    }
    pace.settle = pace.rung !== was;
  };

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
    const most = Math.min(wanted, rungs[pace.rung][1]);
    if (t.w !== w || t.h !== h || t.most !== most) {
      t.w = w;
      t.h = h;
      t.most = most;
      const samples = Math.min(most, gl.getParameter(gl.MAX_SAMPLES));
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
      if (!samples) {
        t.draw = null;
      } else {
        // Left over from drawing straight into it; a multisampled depth would spoil the copy.
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, null);
        t.colour = t.colour || gl.createRenderbuffer();
        t.draw = t.draw || gl.createFramebuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, t.colour);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA8, w, h);
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.draw);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, t.colour);
      }
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, t.depth);
      // Only checked when a picture is made. Without smoothing is better than a black screen.
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) {
        if (!samples) {
          fail('This game cannot draw on this device.');
        } else {
          for (const rung of rungs) rung[1] = 0;
          return picture(unit, w, h, wanted);
        }
      }
    }
    if (!t.draw) return t.fb;
    pending = t;
    return t.draw;
  };

  const replay = (f, used) => {
    let i = 0, prog = null;
    while (i < used) {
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
        if (kind === 0) gl.uniform1i(at, f[i]);
        else if (kind === 16) gl.uniformMatrix4fv(at, false, f, i, n);
        else gl[FLOATS[kind]](at, f, i, n);
        i += n;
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
    spots.length = lines.length;
    lines.forEach((line, i) => {
      const [bx, by, r, ...words] = line.split('\t');
      const span = labels.children[i];
      span.style.left = Number(bx) + 'px';
      span.style.top = Number(by) + 'px';
      spots[i] = [Number(bx), Number(by), Number(r)];
      if (span.textContent !== words.join(' ')) span.textContent = words.join(' ');
      if (Number(bx) > w / 2 && Number(by) < h / 3) edge = Math.min(edge, bx - r);
    });
    panel.style.maxWidth = edge < w ? edge - panel.offsetLeft - 10 + 'px' : '';
    if (picked >= 0) mark();
  };
  // Writing the same words again still repaints them.
  const words = new WeakMap();
  const write = (e, text) => {
    if (words.get(e) === text) return;
    words.set(e, text);
    e.textContent = text;
  };
  let hudAt = 0;
  const stats = { fps: 0, frames: 0, since: performance.now(), cpu: 0, tris: 0, drawn: 0 };
  window.sim = { stats, x, game, pace };
  let last = 0, running = 0, lost = false, broken = false;

  const frame = (now) => {
    running = requestAnimationFrame(frame);
    const dt = last ? (now - last) / 1000 : 0;
    last = now;
    measure(dt);
    const ratio = Math.min(devicePixelRatio || 1, rungs[pace.rung][0]);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    }
    const t0 = performance.now();
    const { input } = views();
    input.fill(0);
    input[0] = dt;
    input[1] = w;
    input[2] = h;
    input[3] = touch ? 1 : 0;
    let held = 0;
    const codes = new Set(tapped ? [77] : []);
    // There is room for eight, so the keys that drive go in first.
    for (const code of keys) if (driving.has(code)) codes.add(code);
    for (const code of keys) codes.add(code);
    tapped = false;
    let made = 0;
    if (padded) {
      const [pressed, pushed] = controller();
      for (const code of pressed) codes.add(code);
      for (const code of codes) { if (held === 8) break; input[5 + held++] = code; }
      for (const code of pushed) {
        // A drifting stick must not cancel the key held the other way.
        if (held === 8 || codes.has(code) || AGAINST[code].some((c) => keys.has(c))) continue;
        input[5 + held++] = code;
        made++;
      }
      if (pressed.size || analog.some((v) => Math.abs(v) > 0.3)) finger = false;
      input.set(analog, 32);
      input[36] = made;
    } else {
      for (const code of codes) { if (held === 8) break; input[5 + held++] = code; }
    }
    input[4] = held;
    input[37] = x.sim_drive && easy.on ? 1 : 0;
    input[38] = finger ? 1 : 0;
    input[39] = away ? 1 : 0;
    if (x.sim_drive) {
      tiltCheck(dt);
      input[40] = way;
      input[41] = beta;
      input[42] = gamma;
      // Which way up the picture is, against the way the sensor's axes were laid out.
      input[43] = (window.screen && screen.orientation ? screen.orientation.angle : window.orientation) || 0;
      input[44] = heard && !silent && !mustAsk ? 1 : 0;
    }
    away = false;
    input[13] = calm.matches ? 1 : 0;
    let down = 0, p = 15;
    sent.clear();
    for (const at of pointers.values()) {
      if (down === 5) break;
      sent.add(at[2]);
      input[p++] = at[2];
      input[p++] = at[0];
      input[p++] = at[1];
      down++;
    }
    input[14] = down;
    input[30] = canvas.width;
    input[31] = canvas.height;
    for (const id of lifted) pointers.delete(id);
    for (const code of released) keys.delete(code);
    lifted.clear();
    released.clear();
    let used = 0;
    try {
      used = x.sim_frame(game, inAt, INPUT, outAt, OUT);
    } catch (err) {
      broken = true;
      cancelAnimationFrame(running);
      fail('The game stopped: ' + err.message);
      return;
    }
    replay(views().out, used);
    hear();
    if (x.sim_haptic) feel();
    stats.cpu += (performance.now() - t0 - stats.cpu) * 0.05;
    stats.frames++;
    if (now - hudAt >= 100) {
      hudAt = now;
      const n = x.sim_hud(game, touch ? 1 : 0, textAt, 256);
      write(hud, decoder.decode(new Uint8Array(x.memory.buffer, textAt, n)));
      const m = x.sim_sound_label(game, textAt, 256);
      write(mute, decoder.decode(new Uint8Array(x.memory.buffer, textAt, m)));
      if (x.sim_labels) label(w, h);
      if (x.sim_progress) keep();
      attend();
      shake.hidden = !(canBuzz && touch);
      easyButton.hidden = !(x.sim_drive && finger);
      steerButton.hidden = easyButton.hidden;
      if (!steerButton.hidden) showWay();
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

  const start = () => {
    cancelAnimationFrame(running);
    if (document.hidden || lost || broken) return;
    last = 0;
    pace.time = pace.frames = pace.calm = 0;
    pace.settle = true;
    stats.frames = 0;
    stats.since = performance.now();
    running = requestAnimationFrame(frame);
  };
  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(running);
    keys.clear();
    pointers.clear();
    away = true;
    if (document.hidden) {
      if (audio) audio.ctx.suspend();
      if (canBuzz) navigator.vibrate(0);
      return;
    }
    if (audio) audio.ctx.resume();
    start();
  });
  // A phone short of memory can take the graphics card away. Asking to have it back and building
  // again keeps the game where it was; doing nothing leaves a black screen for good.
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
    cancelAnimationFrame(running);
    fail('The picture has paused. If it does not come back, load the page again.');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    shadow = pending = null;
    pictures.length = 0;
    try { build(); } catch (err) { fail('The picture could not come back: ' + err.message); return; }
    lost = false;
    away = true;
    if (!broken) document.getElementById('error').hidden = true;
    start();
  });
  start();
  // The page's own error note is for a game that cannot start; this one has.
  window.onerror = null;
})().catch((err) => {
  const e = document.getElementById('error');
  e.textContent = 'This game could not start. Please try a newer phone, tablet or browser.\n\n' + (err.message || err);
  e.hidden = false;
});
