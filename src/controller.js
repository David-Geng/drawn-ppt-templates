(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const art = $('art'), slider = $('clock');
  const actions = {
    match: ['页间 · Magic Move', '横条变成竖柱', '保留 A、B、C 的顺序和数值。用 2 秒缓入缓出，把同一根横条移到对应的柱位。旧刻度先淡出，新刻度在就位时淡入。文字按整块处理。'],
    fade: ['页间 · Dissolve', '从总览切到比较', '从三条纸带的总览切换到 A 与 C 的比较。用 1 秒线性叠化，背景保持纯黑，文字不平移。'],
    right: ['页间 · Move In', '补上最后一项', '保持标题、刻度、A 和 B 静止。用 0.6 秒将 C 的名称、横条与数值一起从右侧移入，末段减速。'],
    zoom: ['页间 · Zoom', '放大一个读数', '在 1.5 秒内以 A 横条的右端为锚点放大画面，切到 A 的数值特写。锚点须留在原位置。'],
    roll: ['页内 · 按键触发', '等讲者发问再揭晓', '先展示 A 和 C 的长度。讲到“A 和 C 相差多少？”时等待。按一次推进，把两项读数移到右边。左边用 2 秒逐位滚出差值，固定小数点。结束后保持画面。']
  };
  let mode = 'match', data = Motion.values(['85.280', '62.400', '48.000']);
  let draw, cursor = 0, task = null, start = 0;
  const duration = () => Motion.duration[mode];
  function showPlayState() {
    $('play').textContent = cursor >= duration() ? '重播' : (cursor === 0 && mode === 'roll' ? '推进' : '播放');
  }
  function pause() {
    if (task !== null) cancelAnimationFrame(task);
    task = null;
    showPlayState();
  }
  function seek(ms) {
    cursor = Math.max(0, Math.min(ms, duration()));
    draw(cursor);
    slider.value = Math.round(cursor);
    $('time').textContent = Math.round(cursor) + ' / ' + duration() + ' ms';
  }
  function tick(t) {
    seek(t - start);
    if (cursor < duration()) task = requestAnimationFrame(tick);
    else pause();
  }
  function play() {
    if (task !== null) { pause(); return; }
    if (cursor === duration()) seek(0);
    start = performance.now() - cursor;
    $('play').textContent = '暂停';
    task = requestAnimationFrame(tick);
  }
  function position(ms) { pause(); seek(ms); showPlayState(); }
  function load(next) {
    pause();
    mode = next;
    draw = makeArtwork(art, mode, data);
    slider.max = duration();
    position(0);
    const [family, title, prompt] = actions[mode];
    $('family').textContent = family;
    $('title').textContent = title;
    $('prompt').textContent = prompt;
    $('msg').textContent = '';
    for (const button of document.querySelectorAll('[data-mode]')) {
      button.setAttribute('aria-pressed', button.dataset.mode === mode ? 'true' : 'false');
    }
  }
  for (const b of document.querySelectorAll('[data-mode]')) {
    b.onclick = () => { load(b.dataset.mode); b.blur(); };
  }
  $('play').onclick = () => { play(); $('play').blur(); };
  $('reset').onclick = () => { position(0); $('reset').blur(); };
  slider.oninput = () => position(Number(slider.value));
  slider.onpointerup = () => slider.blur();
  $('inputs').onsubmit = e => {
    e.preventDefault();
    try {
      data = Motion.values(['a', 'b', 'c'].map(id => $(id).value));
      load(mode);
      document.activeElement.blur();
      $('msg').textContent = '已应用，等待播放。';
    } catch (err) { $('msg').textContent = err.message; }
  };
  $('copy').onclick = async () => {
    $('copy').blur();
    const plain = $('prompt').textContent + ' A、B、C 的长度依次为 ' + data.map(Motion.label).join('、') + ' 毫米。';
    try {
      await navigator.clipboard.writeText(plain);
      $('msg').textContent = '指令已复制。';
    } catch (err) {
      $('msg').textContent = plain;
      const selection = getSelection(), r = document.createRange();
      r.selectNodeContents($('msg')); selection.removeAllRanges(); selection.addRange(r);
    }
  };
  $('save').onclick = () => {
    pause();
    $('save').blur();
    const copy = art.cloneNode(true);
    copy.setAttribute('width', '1280'); copy.setAttribute('height', '720');
    copy.setAttribute('style', 'font-variant-numeric:tabular-nums');
    // 移除完全隐藏的图层，避免在编辑器里暴露尚未推进的读数。
    for (const hidden of copy.querySelectorAll('[opacity="0"]')) hidden.remove();
    // 在结束帧移除画外对象。已停稳的每位数字只保留一个字形，
    // 即使接收软件忽略裁切路径也不会出现多余数字。
    if (cursor === duration()) {
      if (mode === 'fade' || mode === 'zoom') copy.querySelector('#comparison').remove();
      if (mode === 'roll') {
        const answer = copy.querySelector('#answer');
        for (const slot of answer.querySelectorAll('[id^="slot-"]')) {
          const digits = slot.querySelectorAll('text');
          const last = digits[digits.length - 1];
          last.setAttribute('y', '0');
          slot.replaceChildren(last);
        }
        answer.querySelector('defs').remove();
      }
    }
    const xml = new XMLSerializer().serializeToString(copy);
    const url = URL.createObjectURL(new Blob([xml], { type:'image/svg+xml;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = 'shape-' + mode + '-' + Math.round(cursor) + '.svg';
    a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    $('msg').textContent = '已导出当前静态画面。推荐用首帧或末帧插入幻灯片。';
  };
  document.addEventListener('keydown', e => {
    if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.target.matches('button, input, textarea')) return;
    if ([' ', 'ArrowRight', 'PageDown'].includes(e.key)) play();
    else if (['ArrowLeft', 'Home', 'PageUp'].includes(e.key)) position(0);
    else if (e.key.toLowerCase() === 'r') { position(0); play(); }
    else if (e.key === 'End') position(duration());
    else if (e.key === '[' || e.key === ']') position((Math.round(cursor * .06) + (e.key === ']' ? 1 : -1)) / .06);
    else return;
    e.preventDefault();
  });
  load('match');
})();
