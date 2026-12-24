'use strict';
// 两份模板共用 1280 × 720 的画布。长度输入为毫米，图表统一使用 0 到 100 的范围。
const M = require('./motion.js');
const options = {
  paper: { title:'三条纸带', subtitle:'同一把尺，量出多少差距？', lengths:['85.280','62.400','48.000'] },
  phone: { name:'小米手机', headline:'光落在背面', intro:'从镜头、中框到背板，观察光线怎样改变轮廓。',
    lenses:'三枚镜头，共用一圈边界', edge:'侧面，只留一道亮边', finish:'同一种轮廓，三种色调',
    colors:['石墨黑','雾银','浅香槟'], closing:'转到正面，边框隐入黑色' }
};
const white='F4F2EE', gold='E4C490', soft='BABBB9', black='080909';
function canvas(title, notes, transition='') {
  const shapes=[];
  function rect(id,x,y,w,h,fill,r=0) {
    shapes.push({id,x,y,w,h,fill,r,kind:r?'roundRect':'rect'});
  }
  function disc(id,x,y,r,fill) {
    shapes.push({id,x:x-r,y:y-r,w:r*2,h:r*2,kind:'ellipse',fill});
  }
  function type(id,text,x,y,w,sz,color=white,bold=false,align='left') {
    shapes.push({id,text:String(text),x,y,w,h:Math.ceil(sz*1.34),sz:Math.round(sz*.75)/.75,color,bold,align,kind:'textbox'});
  }
  const page={title,notes,transition,background:black,shapes};
  return {page,rect,disc,type};
}
function paper(p) {
  const data=M.values(p.lengths), pages=[], answer=M.gap(data);
  const add=(...args)=>{const a=canvas(...args);pages.push(a.page);return a};
  function header(a,title) {
    a.type('类别','纸带试样',80,39,320,22,gold);
    a.type('标题',title,78,89,1000,48,white,true);
    a.type('单位','单位　毫米',994,39,208,21,soft,false,'right');
    a.type('说明','演示用虚构数据',80,634,530,19,soft);
  }
  {
    const a=add('主题','三条纸带裁成了不同长度。哪两条差得最多？【停顿】【翻页】');
    a.type('题目',p.title,78,243,560,76,white,true);
    a.type('副题',p.subtitle,82,371,595,29,soft);
    a.type('说明','演示用虚构数据',80,634,530,19,soft);
    data.forEach((d,i)=>{
      const h=470*d/100000,x=749+151*i;
      a.rect('!!条'+i,x,600-h,101,h,i?'9FA4A5':gold);
      a.type('!!名'+i,'ABC'[i],x,615,101,23,i?soft:gold,false,'center');
    });
  }
  for(const vertical of [false,true]){
    const a=add(vertical?'竖柱比较':'横条比较',vertical?
      '三项的先后顺序和数值没有变。接下来只看 A 和 C。【翻页】':
      '从零开始读横轴。先看 A，再看 C。【翻页】','morph');
    header(a,vertical?'换个方向，长度比例相同':'三条纸带有多长？');
    if(vertical)a.rect('纵轴',155,204,1.35,340,'777A79');
    a.rect('横轴',vertical?156:208,544,vertical?1024:880,1.35,'777A79');
    for(let k=0;k<=5;k++) {
      const x=208+176*k,y=544-68*k;
      if(vertical){
        a.rect('刻度'+k,148,y,8,1.35,'777A79');
        a.type('纵标'+k,20*k,66,y-14,67,20,soft,false,'right');
      }else{
        a.rect('刻度'+k,x,544,1.35,8,'777A79');
        a.type('横标'+k,20*k,x-33,559,66,20,soft,false,'center');
      }
    }
    data.forEach((d,i)=>{
      const {x,y,w,h}=M.barAt(i,d,vertical?1:0),mid=x+w/2;
      a.rect('!!条'+i,x,y,w,h,i?'A8ACB0':gold);
      a.type('!!名'+i,'ABC'[i],vertical?mid-40:93,vertical?556:y+4,vertical?80:68,27,white,false,vertical?'center':'right');
      a.type('!!值'+i,M.label(d),vertical?mid-72:x+w+16,vertical?y-48:y+4,144,26,white,false,vertical?'center':'left');
    });
  }
  for(const show of [false,true]){
    const a=add(show?'差值揭晓':'等待讲者',show?
      '【加重语气】两条纸带相差 '+answer+' 毫米。【停顿】':'看 A 和 C 的读数。它们相差多少？【停顿】【推进】',show?'morph':'fade');
    header(a,'A 和 C 相差多少？');
    [0,2].forEach((i,j)=>{
      const left=show?786:95+j*595,y=show?253+163*j:304;
      a.type('!!试样'+i,'ABC'[i],left,y+(show?18:21),65,show?33:44,soft);
      a.type('!!读数'+i,M.label(data[i]),left+(show?74:94),y,show?355:402,show?58:77,j?white:gold);
    });
    if(show){
      a.type('长度差',answer,77,267,642,128,gold,true);
      a.type('解释','长度差的绝对值（毫米）',85,458,580,27,soft);
    }
  }
  return pages;
}

// 顺序色标用等距线性渐变。圆、圆角矩形和文字都是独立的 PowerPoint 对象。
const metal=['645744','F7E3C1','A98E6A','FEEAC7','554A37'];
const glass=['020509','2B3946','0E1926','05090E'];
const finishes=[['4D5256','272A2D','111417'],['EAE8E2','B8B9BA','757B81'],['F0DFC0','C5AB87','8E7456']];
function optics(a,prefix,x,y,r) {
  const d=(name,dx,dy,f,col)=>a.disc('!!'+prefix+name,x+dx*r,y+dy*r,r*f,col);
  d('外层',0,0,1,metal); d('环',0,0,.978,'17191B');d('内盘',0,0,.917,['343537','090A0D','1F2124']);
  [[-.35,-.35],[.35,-.35],[-.35,.35]].forEach(([u,v],i)=>{
    const name='镜头'+i;
    d(name+'圈',u,v,.312,['74777B','121316','56585A']);
    d(name+'座',u,v,.299,'040508');d(name+'镜片',u,v,.230,glass);
    d(name+'光阑',u,v,.165,'06090E');d(name+'反光',u-.063,v-.078,.044,'738A9A');
    d(name+'微光',u+.066,v+.075,.020,'43505D');
  });
  d('补光圈',.35,.35,.141,'59513D');d('补光',.35,.35,.113,['FFF4CD','D9CBAD']);
}
function back(a,prefix,x,y,h,finish=2) {
  const w=h*.49, r=h*.069;
  const frame=(name,l,t,b,c,fill,radius)=>a.rect('!!'+prefix+name,l,t,b,c,fill,radius);
  frame('键',x+w-h*.008,y+h*.33,h*.014,h*.12,'8F8476',h*.005);
  frame('框',x,y,w,h,finish===2?metal:['747779','DDDDDD','44474A','A9ACAE'],r);
  frame('背板',x+h*.009,y+h*.009,w-h*.018,h*.982,finishes[finish],r-h*.007);
  optics(a,prefix,x+w/2,y+h*.231,h*.180);
}
function phone(p) {
  const pages=[];
  function make(label,note,mode){
    const a=canvas(label,note,mode); pages.push(a.page);
    a.type('声明','小米手机概念设计  /  非官方',74,45,620,19,gold);
    return a;
  }
  {
    const a=make('主题','这是一次独立的外观设计练习。我们先从背面看起。【翻页】');
    back(a,'主机',801,68,584);
    a.type('题名',p.name,71,233,641,82,white,true);
    a.type('题眼',p.headline,75,364,670,44,gold,true);
    a.type('导言',p.intro,77,558,685,24,soft);
  }
  {
    const a=make('镜头','先看外圈，再看三枚镜头怎样排列。圆形把镜头和补光灯收进同一块区域。【翻页】','morph');
    optics(a,'主机',922,359,268);
    a.type('对象','镜组',73,236,531,70,white,true);
    a.type('标题',p.lenses,77,353,548,35,gold);
    a.type('说明','左侧两枚，右上方一枚。',78,556,565,24,soft);
  }
  {
    const a=make('中框','把手机转到侧面。上沿的一道光勾出中框，靠左的凸起是镜组。【翻页】','fade');
    a.type('标题',p.edge,72,147,1138,58,white,true);
    a.rect('镜台',161,355,310,44,metal,17);
    a.rect('镜台边线',173,354,286,7,'383A3D',3);
    a.rect('机身',76,385,1128,78,['9C815C','FFE6BA','8A7255','F6DAB2','504431'],35);
    a.rect('中框',83,390,1114,67,['AD926D','E9CDA6','B9A07D','625543'],30);
    a.rect('按键一',399,412,149,17,['4C4436','EED7B7','76634C'],8);
    a.rect('按键二',574,412,74,17,['4C4436','EED7B7','76634C'],8);
    a.type('说明','镜组微微抬起，两枚按键沿中框排开。',78,568,1100,25,soft);
  }
  {
    const a=make('配色','让同一束光落在三种背板上。轮廓相同，明暗的变化来自色调。【停顿】【翻页】','right');
    a.type('标题',p.finish,73,107,1125,48,white,true);
    p.colors.forEach((name,i)=>{
      const x=202+i*340;
      back(a,'色样'+i,x,212,382,i);
      a.type('颜色'+i,name,x-27,621,242,24,i===2?gold:white,false,'center');
    });
  }
  {
    const a=make('收束','回到正面。屏幕熄灭时，边缘只留一圈光。【停顿】谢谢。','fade');
    back(a,'背面',897,82,533,0);
    a.rect('正面边缘',747,119,260,532,metal,38);
    a.rect('正面玻璃',751,123,252,524,['303339','0A0C0E','020203','17191C'],35);
    a.disc('前摄',877,143,6,'020305');
    a.type('题名',p.name,71,237,650,68,white,true);
    a.type('收束',p.closing,76,353,650,38,gold);
    a.type('说明','外观与配色均为原创示意。',77,562,622,23,soft);
  }
  return pages;
}
module.exports={options,paper,phone};


