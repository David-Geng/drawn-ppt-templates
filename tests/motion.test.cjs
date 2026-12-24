const {test} = require('node:test');
const assert = require('node:assert/strict');
const M = require('../src/motion.js');
const near = (x, y, eps=1e-6) => assert.ok(Math.abs(x-y) <= eps, x+' ≠ '+y);

test('四种页间转场与一次页内推进，各自有固定时长', () => {
  assert.deepEqual(M.duration, {match:2000, fade:1000, right:600, zoom:1500, roll:2000});
  for (const [mode, time] of Object.entries(M.duration)) {
    assert.equal(M.at(mode,-10),0);
    assert.equal(M.at(mode,time+1),1);
    let previous = 0;
    for (let ms=0; ms<=time; ms++) {
      const now = M.at(mode,ms);
      assert.ok(now >= previous && now <= 1);
      if (mode === 'fade') near(now, ms/time);
      if (mode === 'right') assert.ok(now >= ms/time - 1e-8);
      previous = now;
    }
  }
  assert.throws(() => M.at('spin',10));
});

test('缓入缓出曲线对称，末端停稳', () => {
  for (let i=0; i<=100; i++) near(M.ease(i/100) + M.ease(1-i/100), 1);
  assert.ok(M.ease(.01) < .001);
  assert.ok(1 - M.enter(.99) < .00001);
});

test('三条横带变为三根竖柱，最大长度下也不相交', () => {
  const data = M.values(['85.280','62.400','48.000']);
  for (let j=0; j<3; j++) {
    const a = M.barAt(j,data[j],0), b = M.barAt(j,data[j],1);
    near(a.w / 880, data[j] / 100000);
    near(b.h / 340, data[j] / 100000);
    near(b.y+b.h,544);
    near(b.x,242+320*j);
  }
  for (let k=0; k<=2000; k++) {
    const shapes = [0,1,2].map(i => M.barAt(i,100000,k/2000));
    for (let i=1; i<3; i++) {
      const a = shapes[i-1], b = shapes[i];
      assert.ok(a.x + a.w <= b.x || a.y + a.h <= b.y);
      assert.ok(b.x + b.w < 1280 && b.y >= 0 && b.y+b.h < 720);
    }
  }
});

test('沿标记放大时，锚点不漂移', () => {
  for (const x of [216.8,958.464,1088]) {
    for (let k=0; k<=120; k++) {
      const a = M.focusAt(x,241,.77+.71*k/120);
      near(a.x + x*a.scale,x);
      near(a.y + 241*a.scale,241);
    }
  }
});

test('按千分之一毫米计算，保留末尾的零并且拒绝越界输入', () => {
  for (const [a,c,answer] of [['85.280','48','37.280'],['1','1','0.000'],['1.001','100','98.999'],['3.8','3.799','0.001']]) {
    assert.equal(M.gap(M.values([a,60,c])),answer);
    assert.equal(M.gap(M.values([c,60,a])),answer);
  }
  for (const bad of ['1.0001','1e1','-1','0','100.001','',NaN,Infinity]) {
    assert.throws(() => M.values([1,bad,1]));
  }
  assert.throws(() => M.values([10,20]));
});

test('小数点固定，所有数字按序停稳，速度连续且无回弹', () => {
  for (const number of ['37.280','0.000','99.000','26.914','3.507']) {
    const parts = M.drums(number);
    let result = '', last = 0;
    for (const d of parts) {
      if (d.fixed) {
        assert.equal(M.drumAt(d,1000),0); result += d.text;
      } else {
        assert.ok(last < d.end && d.end < M.duration.roll);
        assert.equal(M.drumAt(d,d.start),0);
        assert.equal(M.drumAt(d,d.end),d.count);
        let prev = 0;
        for (let ms=0; ms<=M.duration.roll; ms++) {
          const next = M.drumAt(d,ms);
          assert.ok(next >= prev && next <= d.count);
          prev = next;
        }
        result += prev % 10; last = d.end;
      }
    }
    assert.equal(result,number);
  }
  for (const x of [.15,.47]) {
    const dt = .00001;
    near((M.travel(x)-M.travel(x-dt))/dt,(M.travel(x+dt)-M.travel(x))/dt);
  }
});

test('按时间取样，跳帧、倒看和不同刷新率下的同一时刻位置相同', () => {
  const d = M.drums('37.280')[0];
  const snapshot = t => [M.drumAt(d,t), M.barAt(1,62400,M.at('match',t))];
  const reference = snapshot(1000);
  for (const fps of [24,30,60,90,120,144]) {
    for (let i=0;i<fps;i++) snapshot(i*1000/fps);
    assert.deepEqual(snapshot(fps*1000/fps),reference);
    snapshot(2000);
    assert.deepEqual(snapshot(1000),reference);
  }
});

