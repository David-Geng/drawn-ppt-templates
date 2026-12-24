/* 时间单位为毫秒。相同的时间戳始终得到相同的位置。 */
(function (root, build) {
  const api = build();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Motion = api;
})(globalThis, function () {
  'use strict';
  const duration = Object.freeze({ match: 2000, fade: 1000, right: 600, zoom: 1500, roll: 2000 });
  const clamp = x => Math.max(0, Math.min(1, x));
  const mix = (a, b, u) => a + (b - a) * u;
  const unit = (t, a, b) => clamp((t - a) / (b - a));
  function smooth(t, a, b) {
    const u = unit(t, a, b);
    return u * u * (3 - 2 * u);
  }

  // 求解 cubic-bezier(.42,0,.58,1) 的横坐标，再取同一参数的纵坐标。
  function ease(t) {
    if (t <= 0 || t >= 1) return clamp(t);
    let lo = 0, hi = 1;
    for (let i = 0; i < 22; i++) {
      const v = (lo + hi) / 2, z = 1 - v;
      const x = 3 * z * z * v * .42 + 3 * z * v * v * .58 + v ** 3;
      if (x < t) lo = v;
      else hi = v;
    }
    const u = (lo + hi) / 2;
    return u * u * (3 - 2 * u);
  }
  function enter(t) {
    const u = clamp(t);
    return 1 - (1 - u) ** 3 * (1 + 1.18 * u + .56 * u * u);
  }

  // 用整数保存千分之一毫米。显示到三位小数，避免浮点减法的尾差。
  function values(raw) {
    if (!Array.isArray(raw) || raw.length !== 3) throw Error('请提供三项长度');
    const list = raw.map(v => {
      const text = String(v).trim();
      if (!/^\d{1,3}(\.\d{1,3})?$/.test(text)) throw Error('每项长度最多保留三位小数');
      const [whole, fraction = ''] = text.split('.');
      const n = Number(whole) * 1000 + Number(fraction.padEnd(3, '0'));
      if (n < 1000 || n > 100000) throw Error('长度须在 1 至 100 毫米之间');
      return n;
    });
    return list;
  }
  const label = n => (n / 1000).toFixed(3);
  const gap = list => label(Math.abs(list[0] - list[2]));

  // 统一以左下角为基点。横条先收短，再分开，最后按新坐标系升高。
  function barAt(i, value, u) {
    const p = clamp(u);
    const x = mix(208, 242 + 320 * i, smooth(p, .10, .81));
    const bottom = mix(263 + 112 * i, 544, smooth(p, .20, .85));
    const w = mix(880 * value / 100000, 128, smooth(p, 0, .53));
    const h = mix(44, 340 * value / 100000, smooth(p, .45, 1));
    return { x, y: bottom - h, w, h };
  }
  // 点 (cx,cy) 经此变换后的屏幕坐标保持不变。
  function focusAt(cx, cy, scale) {
    return { x: cx * (1 - scale), y: cy * (1 - scale), scale };
  }

  // 对平滑的速度曲线积分，保留起转、匀速和制动三个阶段。
  function travel(u) {
    const x = clamp(u);
    if (x === 0 || x === 1) return x;
    const up = .15, down = .53, area = 1 - (up + down) / 2;
    const areaTo = k => k * k * k * (1 - k / 2);
    if (x < up) return up * areaTo(x / up) / area;
    if (x > 1 - down) return 1 - down * areaTo((1 - x) / down) / area;
    return (x - up / 2) / area;
  }
  function drums(number) {
    const chars = Array.from(number);
    const n = chars.filter(c => c !== '.').length;
    let index = 0;
    return chars.map(c => {
      if (c === '.') return { fixed: true, text: c };
      const a = index++ / Math.max(1, n - 1);
      return { fixed: false, count: 10 + Number(c), start: 370 + 235 * a, end: 1220 + 700 * a };
    });
  }
  function drumAt(d, ms) {
    if (d.fixed) return 0;
    return d.count * travel(unit(ms, d.start, d.end));
  }
  function at(mode, ms) {
    if (!Object.hasOwn(duration, mode)) throw Error('未知动作');
    const p = clamp(ms / duration[mode]);
    if (mode === 'fade') return p;
    if (mode === 'right') return enter(p);
    return ease(p);
  }
  return { duration, mix, unit, smooth, ease, enter, values, label, gap, barAt, focusAt, travel, drums, drumAt, at };
});
