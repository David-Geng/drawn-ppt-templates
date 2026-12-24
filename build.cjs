'use strict';
// Node.js 22.2+。使用内置 ZIP 压缩和文本化的 Office 母版骨架，离线重建两份模板。
const fs = require('node:fs');
const path = require('node:path');
const {deflateRawSync,crc32} = require('node:zlib');
const {options,paper,phone}=require('./src/layouts.cjs');
const base=require('./src/office.json');

const xml = v => String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const px = x => Math.round(x*9525);
const color = c => `<a:srgbClr val="${c}"/>`;
function paint(fill) {
  if(!fill) return '<a:noFill/>';
  if(!Array.isArray(fill)) return `<a:solidFill>${color(fill)}</a:solidFill>`;
  const stops=fill.map((c,i)=>`<a:gs pos="${Math.round(100000*i/(fill.length-1))}">${color(c)}</a:gs>`);
  return `<a:gradFill><a:gsLst>${stops.join('')}</a:gsLst><a:lin ang="7560000" scaled="1"/></a:gradFill>`;
}
function textBody(s) {
  const alignment={left:'l',right:'r',center:'ctr'}[s.align];
  const font=['latin','ea','cs'].map(f=>`<a:${f} typeface="Microsoft YaHei"/>`).join('');
  return `<p:txBody><a:bodyPr wrap="none" lIns="0" tIns="0" rIns="0" bIns="0" anchor="ctr"><a:noAutofit/></a:bodyPr><a:lstStyle/>
<a:p><a:pPr algn="${alignment}"><a:buNone/></a:pPr><a:r><a:rPr lang="zh-CN" sz="${Math.round(s.sz*75)}" b="${s.bold?1:0}">${paint(s.color)}${font}</a:rPr><a:t>${xml(s.text)}</a:t></a:r></a:p></p:txBody>`;
}
function shape(s,i) {
  const {x,y,w,h}=s;
  if(!(w>0 && h>0 && x>=0 && y>=0 && x+w<=1280 && y+h<=720)) throw Error('超出画面 '+s.id);
  const textbox=s.kind==='textbox';
  const adjustment=s.r?`<a:gd name="adj" fmla="val ${Math.round(Math.min(.5,s.r/Math.min(w,h))*100000)}"/>`:'';
  return `<p:sp><p:nvSpPr><p:cNvPr id="${i+2}" name="${xml(s.id)}"/><p:cNvSpPr${textbox?' txBox="1"':''}/><p:nvPr/></p:nvSpPr>
<p:spPr><a:xfrm><a:off x="${px(x)}" y="${px(y)}"/><a:ext cx="${px(w)}" cy="${px(h)}"/></a:xfrm>
<a:prstGeom prst="${textbox?'rect':s.kind}"><a:avLst>${adjustment}</a:avLst></a:prstGeom>${paint(s.fill)}<a:ln w="0"><a:noFill/></a:ln></p:spPr>${textbox?textBody(s):''}</p:sp>`;
}
function transition(kind) {
  if(!kind) return '';
  const t=(ms,action)=>`<p:transition advClick="1" p14:dur="${ms}">${action}</p:transition>`;
  if(kind==='right') return t(600,'<p:cover dir="l"/>');
  if(kind==='fade') return t(1000,'<p:fade/>');
  return `<mc:AlternateContent><mc:Choice Requires="p159">${t(2000,'<p159:morph option="byObject"/>')}</mc:Choice><mc:Fallback>${t(1000,'<p:fade/>')}</mc:Fallback></mc:AlternateContent>`;
}
function slide(page) {
  if(new Set(page.shapes.map(s=>s.id)).size!==page.shapes.length) throw Error('请为每个对象取不同的名称');
  return `<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main"
xmlns:p159="http://schemas.microsoft.com/office/powerpoint/2015/09/main" mc:Ignorable="p14 p159">
<p:cSld name="${xml(page.title)}"><p:bg><p:bgPr>${paint(page.background)}</p:bgPr></p:bg><p:spTree>
<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm/></p:grpSpPr>
${page.shapes.map(shape).join('\n')}</p:spTree></p:cSld>${transition(page.transition)}</p:sld>`;
}

// 每个条目都用固定时间写入，便于比较相同输入得到的结果。
function pack(parts) {
  const blocks=[],index=[];
  let offset=0;
  for(const [key,value] of Object.entries(parts)){
    const name=Buffer.from(key),raw=Buffer.from(value),compressed=deflateRawSync(raw);
    const head=Buffer.alloc(30);
    head.writeUInt32LE(0x04034b50);head.writeUInt16LE(20,4);head.writeUInt16LE(8,8);
    head.writeUInt16LE(33,12);head.writeUInt32LE(crc32(raw),14);
    head.writeUInt32LE(compressed.length,18);head.writeUInt32LE(raw.length,22);head.writeUInt16LE(name.length,26);
    const entry=Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50);entry.writeUInt16LE(20,4);
    head.copy(entry,6,4);entry.writeUInt32LE(offset,42);
    blocks.push(head,name,compressed);index.push(entry,name);
    offset+=head.length+name.length+compressed.length;
  }
  const dir=Buffer.concat(index),end=Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);end.writeUInt16LE(index.length/2,8);end.writeUInt16LE(index.length/2,10);
  end.writeUInt32LE(dir.length,12);end.writeUInt32LE(offset,16);
  return Buffer.concat([...blocks,dir,end]);
}
function write(pages,source,file) {
  if(pages.length!==5) throw Error('当前母版关系表预设五页');
  const {_note,...parts}=base;
  for(const key of ['slideMasters/theme/theme2','notesMasters/theme/theme3'])parts['ppt/'+key+'.xml']=base['ppt/theme/theme1.xml'];
  pages.forEach((page,i)=>{
    parts['ppt/slides/slide'+(i+1)+'.xml']=slide(page);
    parts['ppt/notesSlides/notesSlide'+(i+1)+'.xml']=_note.replace('{{cue}}',()=>xml(page.notes)).replace('{{origin}}',()=>xml(source));
  });
  return {file,bytes:pack(parts)};
}
function build() {
  if(!crc32) throw Error('请使用 Node.js 22.2 或更新版本');
  return [
    write(paper(options.paper),'虚构数据，仅供排版演示。','Drawn-Data.pptx'),
    write(phone(options.phone),'原创外观示意，非官方概念设计。','Xiaomi-Concept.pptx')
  ];
}
if(require.main===module){
  const out=path.resolve(process.argv[2]||'dist');
  fs.mkdirSync(out,{recursive:true});
  for(const {file,bytes} of build()){
    fs.writeFileSync(path.join(out,file),bytes);
    console.log('已生成',file);
  }
}
module.exports={build};

