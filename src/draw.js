/* 在 SVG 中只构造一次文字与路径。播放期间只更新位移、大小和透明度。 */
(function () {
  'use strict';
  const { smooth, mix, label, gap, barAt, focusAt, drums, drumAt, at } = Motion;
  const ink = '#f4f2ee', muted = '#acaeae', gold = '#e4c490', ground = '#080909';
  const ns = 'http://www.w3.org/2000/svg';
  const set = (el, attrs) => {
    for (const [key, val] of Object.entries(attrs)) el.setAttribute(key, String(val));
    return el;
  };
  function node(parent, tag, attrs = {}, text) {
    const el = document.createElementNS(ns, tag);
    set(el, attrs);
    if (text !== undefined) el.textContent = text;
    parent.appendChild(el);
    return el;
  }
  const group = (g, id) => node(g, 'g', { id });
  const op = (e, value) => e.setAttribute('opacity', value);
  const tx = (e, x, y, z = 1) => e.setAttribute('transform', 'translate(' + x + ' ' + y + ') scale(' + z + ')');
  const text = (g, x, y, value, size, fill = ink, weight = 400, anchor = 'start') =>
    node(g, 'text', { x, y, fill, 'font-size': size, 'font-weight': weight, 'text-anchor': anchor }, value);
  const rect = (g, x, y, width, height, fill) => node(g, 'rect', { x, y, width, height, fill });
  function line(g, x1, y1, x2, y2) {
    node(g, 'line', { x1, y1, x2, y2, stroke: '#777a79', 'stroke-width': 1.35 });
  }
  function header(g, title) {
    text(g, 80, 70, '纸带试样', 23, gold, 500);
    text(g, 80, 142, title, 49, ink, 600);
    text(g, 1200, 69, '单位　毫米', 21, muted, 400, 'end');
    text(g, 80, 663, '演示用虚构数据', 20, '#a0a3a1');
  }
  function axis(g, vertical) {
    if (vertical) line(g, 156, 204, 156, 544);
    line(g, vertical ? 156 : 208, 544, vertical ? 1180 : 1088, 544);
    for (let i = 0; i <= 5; i++) {
      const x = 208 + 176 * i, y = 544 - 68 * i;
      if (vertical) {
        line(g, 148, y, 156, y);
        text(g, 134, y + 7, i * 20, 21, muted, 400, 'end');
      } else {
        line(g, x, 544, x, 552);
        text(g, x, 584, i * 20, 21, muted, 400, 'middle');
      }
    }
  }
  function makeChart(parent, data, mode) {
    const box = group(parent, 'comparison');
    header(box, '三条纸带有多长？');
    const panel = group(box, 'plot');
    const horizontal = group(panel, 'horizontal-axis');
    const vertical = group(panel, 'vertical-axis');
    axis(horizontal, false);
    axis(vertical, true);
    const rows = data.map((v, i) => {
      const row = group(panel, 'row-' + i);
      const h = barAt(i, v, 0), end = barAt(i, v, 1);
      const mark = rect(row, 0, 0, 1, 1, i === 0 ? gold : '#a8acb0');
      const hText = group(row, 'h-labels-' + i);
      const vText = group(row, 'v-labels-' + i);
      const name = ['A', 'B', 'C'][i];
      text(hText, 158, h.y + 31, name, 29, ink, 520, 'end');
      text(hText, h.x + h.w + 18, h.y + 31, label(v), 27, ink, 480);
      text(vText, end.x + 64, 586, name, 27, ink, 500, 'middle');
      text(vText, end.x + 64, end.y - 16, label(v), 27, ink, 480, 'middle');
      return { row, hText, vText, mark };
    });
    return function draw(ms, p) {
      const morph = mode === 'match' ? p : 0;
      const old = 1 - smooth(morph, .01, .23), next = smooth(morph, .77, 1);
      op(horizontal, old);
      op(vertical, next);
      rows.forEach(({ row, mark, hText, vText }, i) => {
        const shape = barAt(i, data[i], morph);
        set(mark, { transform: 'translate(' + shape.x + ' ' + shape.y + ') scale(' + shape.w + ' ' + shape.h + ')' });
        op(hText, old);
        op(vText, next);
        if (mode === 'right' && i === 2) {
          tx(row, (1 - p) * 260, 0);
          op(row, smooth(p, 0, .68));
        }
      });
    };
  }

  function makeDetail(parent, data) {
    const detail = group(parent, 'detail');
    rect(detail, 0, 0, 1280, 720, ground);
    header(detail, '试样 A 的长度');
    text(detail, 76, 422, label(data[0]), 154, gold, 600);
    text(detail, 86, 502, '毫米', 32, muted);
    const mark = barAt(0, data[0], 0);
    const x = mark.x + mark.w, y = mark.y + mark.h / 2;
    return (ms, p) => {
      const a = focusAt(x, y, 1 + .48 * p);
      const b = focusAt(x, y, .77 + .23 * p);
      tx(parent.querySelector('#comparison'), a.x, a.y, a.scale);
      tx(detail, b.x, b.y, b.scale);
      op(detail, smooth(p, .22, .82));
    };
  }

  function makeCompare(parent, data, roll) {
    const main = group(parent, 'difference');
    rect(main, 0, 0, 1280, 720, ground);
    header(main, 'A 和 C 相差多少？');
    const pairs = [0, 2].map(i => {
      const g = group(main, 'value-' + i);
      text(g, 0, 0, i === 0 ? 'A' : 'C', 46, muted, 450);
      text(g, 103, 0, label(data[i]), 78, i === 0 ? gold : ink, 520);
      return g;
    });
    if (!roll) {
      tx(pairs[0], 100, 396);
      tx(pairs[1], 690, 396);
      return (ms, p) => op(main, p);
    }
    const answer = group(main, 'answer');
    const defs = node(answer, 'defs');
    const clip = node(defs, 'clipPath', { id: 'digit-window' });
    rect(clip, -51, -110, 102, 132, 'white');
    const run = drums(gap(data));
    let left = 123;
    const parts = run.map((d, i) => {
      const g = group(answer, 'slot-' + left);
      tx(g, left, 422);
      if (d.fixed) {
        text(g, 0, 0, '.', 125, gold, 600, 'middle');
        left += 53;
        return { g, d };
      }
      const track = node(node(g, 'g', { 'clip-path': 'url(#digit-window)' }), 'g');
      for (let n = 0; n <= d.count; n++) text(track, 0, 145 * n, n % 10, 125, gold, 600, 'middle');
      left += 88;
      if (run[i + 1]?.fixed) left -= 30;
      return { g, d, track };
    });
    const caption = text(answer, 86, 501, '长度差的绝对值（毫米）', 27, muted);
    return ms => {
      const p = Motion.ease(Motion.unit(ms, 0, 1000));
      tx(pairs[0], mix(100, 793, p), 396 - 80 * p - 44 * Math.sin(Math.PI * p), 1 - .26 * p);
      tx(pairs[1], mix(690, 793, p), 396 + 81 * (1 - (1 - p) ** 3), 1 - .26 * p);
      for (const { g, d, track } of parts) {
        if (d.fixed) op(g, smooth(ms, 510, 710));
        else {
          op(g, smooth(ms, d.start + 38, d.start + 192));
          tx(track, 0, -145 * drumAt(d, ms));
        }
      }
      op(caption, smooth(ms, 718, 1020));
    };
  }

  window.makeArtwork = function (svg, mode, data) {
    svg.replaceChildren();
    set(svg, { viewBox: '0 0 1280 720', 'font-family': 'system-ui, "Microsoft YaHei", "PingFang SC", sans-serif', 'font-variant-numeric': 'tabular-nums' });
    rect(svg, 0, 0, 1280, 720, ground);
    const chart = mode === 'roll' ? null : makeChart(svg, data, mode);
    let secondary = null;
    if (mode === 'zoom') secondary = makeDetail(svg, data);
    if (mode === 'fade' || mode === 'roll') secondary = makeCompare(svg, data, mode === 'roll');
    return ms => {
      const p = at(mode, ms);
      if (chart) chart(ms, p);
      if (secondary) secondary(ms, p);
    };
  };
})();
