'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {inflateRawSync,crc32}=require('node:zlib');
const {build}=require('../build.cjs');
const {paper,options,phone}=require('../src/layouts.cjs');

function unpack(bytes){
  const files={};
  let i=0;
  while(bytes.readUInt32LE(i)===0x04034b50){
    const size=bytes.readUInt32LE(i+18);
    const n=bytes.readUInt16LE(i+26);
    const name=bytes.toString('utf8',i+30,i+30+n);
    const pos=i+30+n;
    const raw=inflateRawSync(bytes.subarray(pos,pos+size));
    assert.equal(crc32(raw),bytes.readUInt32LE(i+14));
    assert.equal(raw.length,bytes.readUInt32LE(i+22));
    files[name]=raw.toString('utf8');
    i=pos+size;
  }
  assert.equal(bytes.readUInt32LE(i),0x02014b50);
  assert.equal(bytes.readUInt16LE(bytes.length-12),Object.keys(files).length);
  return files;
}
test('两份模板都能独立生成，且每页图形和备注与源定义一致',()=>{
  const projects=[paper(options.paper),phone(options.phone)];
  const products=build();
  assert.equal(products.length,2);
  products.forEach(({bytes},index)=>{
    const parts=unpack(bytes);
    for(const [name,xml] of Object.entries(parts)){
      assert.match(name,/\.(xml|rels)$/);
      assert.doesNotMatch(xml,/TargetMode="External"|<p:pic\b|hidden="1"|show="0"|file:\/\//);
    }
    assert.equal(Object.keys(parts).filter(k=>/^ppt\/slides\/slide\d+.xml$/.test(k)).length,5);
    projects[index].forEach((page,i)=>{
      const s=parts['ppt/slides/slide'+(i+1)+'.xml'];
      assert.equal((s.match(/<p:sp>/g)||[]).length,page.shapes.length);
      assert.ok(parts['ppt/notesSlides/notesSlide'+(i+1)+'.xml'].includes(page.notes));
      if(index===1) assert.match(s,/非官方/);
      if(i>0) assert.match(s,/advClick="1"/);
      if(page.transition==='morph') assert.match(s,/p159:morph option="byObject"/);
    });
  });
});
test('改数值会重算纸带宽度和答案，改配色名会更新图注',()=>{
  const a=paper({...options.paper,lengths:['50','40','15.100']});
  assert.equal(a[1].shapes.find(s=>s.id==='!!条0').w,440);
  assert.equal(a[4].shapes.find(s=>s.id==='长度差').text,'34.900');
  const b=phone({...options.phone,colors:['灰','白','金']});
  assert.equal(b[3].shapes.find(s=>s.id==='颜色2').text,'金');
});

