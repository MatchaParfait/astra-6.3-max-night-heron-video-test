// Build the 2D camera map from the same orthographic render, bank and camera samples.
// Use the five beat stills as references, not as proxies for the bird coordinates.
import {readFileSync, writeFileSync} from 'node:fs';
import {resolve, join} from 'node:path';

const dir=resolve(process.argv[2] || 'out/scene');
const {bank,stations,overhead,path,beats,strike,duration}=JSON.parse(readFileSync(join(dir,'layout.json')));
const W=2144,H=1490,X=x=>1072+x*102,Y=z=>462+z*102;
const bg='#10232b',ink='#f8f1df',gold='#ffc16f',teal='#92e5de',muted='#b8d0d3';
const nodes=[];
const el=(name,props,body='')=>nodes.push('<'+name+' '+Object.entries(props)
  .map(([k,v])=>k+'="'+v+'"').join(' ')+'>'+body+'</'+name+'>');
function line(points,stroke,width=2,options={}){
  el('polyline',{points:points.map(p=>p.map(x=>x.toFixed(2)).join(',')).join(' '),
    fill:'none',stroke,'stroke-width':width,'stroke-linejoin':'round','stroke-linecap':'round',...options});
}
function label(x,y,body,size=30,fill=ink,anchor='start',weight=500,options={}){
  el('text',{x,y,fill,'text-anchor':anchor,'font-size':size,'font-weight':weight,...options},body);
}
const box=(x,y,width,height,fill,rx=0,extra={})=>el('rect',{x,y,width,height,fill,rx,...extra});
const dot=(cx,cy,r,fill,options={})=>el('circle',{cx,cy,r,fill,...options});
const pic=(file,x,y,width,height,extra={})=>el('image',{x,y,width,height,
  'xlink:href':'data:image/png;base64,'+readFileSync(join(dir,file)).toString('base64'),...extra});
const pt=([x,z])=>[X(x),Y(z)];
const eye=({eye:[x,,z]})=>pt([x,z]);
const frame=t=>'t'+t.toFixed(2).padStart(5,'0')+'.png';
let seed=721;
const rand=()=>((seed=seed*16807%2147483647)/2147483647);
const num=i=>'0'+(i+1);

nodes.push('<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" font-family="Noto Sans CJK SC, sans-serif">');
nodes.push('<defs><linearGradient id="river" x1="0" y1="0" x2="0" y2="1">'+
  '<stop offset="0" stop-color="#234651"/><stop offset=".42" stop-color="#2c5660"/><stop offset="1" stop-color="#132c39"/></linearGradient>'+
  '<clipPath id="map"><rect x="0" y="126" width="'+W+'" height="1070"/></clipPath></defs>');
box(0,0,W,H,bg);
label(50,82,'水边有五团东西',54,ink,'start',700);
line([[466,38],[466,91]],'#52696e',2);
label(498,79,'河岸站位与运镜',38,muted);
line([[1282,67],[1356,67]],gold,6);
label(1375,77,'摄影机路线',29);
line([[1588,67],[1662,67]],muted,3,{'stroke-dasharray':'9 8'});
label(1680,77,'拍摄方向',29);
dot(1893,67,13,'none',{stroke:teal,'stroke-width':4});dot(1893,67,4,teal);
label(1924,77,'预留入水点',29);
nodes.push('<g clip-path="url(#map)">');
box(0,126,W,1070,'url(#river)');
for(let i=0;i<670;i++){
  const x=rand()*W,y=126+1068*rand(),len=6+rand()*69;
  line([[x,y],[x+len*.56,y-1],[x+len,y+1]],'#c6e8e5',.8+rand()*2.8,{opacity:.025+rand()*.065});
}
const shore=bank.shore.map(pt);
line(shore,'#93c3bc',31,{opacity:.085});
line(shore,'#8ac0bd',11,{opacity:.31});
line(shore,'#748774',3,{fill:'#546759'});
for(let i=0;i<470;i++){
  const x=rand()*W,y=314+rand()*128;
  dot(x,y,1+rand()*4,rand()>.5?'#9caa77':'#2f423f',{opacity:.33});
}
for(const [i,rock] of bank.rocks.entries()){
  const polygon=rock.map(pt);
  line(polygon,'#152c36',8,{opacity:.66,transform:'translate(1,9)',fill:'#152c36'});
  line(polygon,'#44565a',4,{fill:i<5?'#9a9f91':['#6d7b74','#6f7d7d','#78877f'][i%3]});
  const centre=polygon.reduce(([a,b],[x,y])=>[a+x/polygon.length,b+y/polygon.length],[0,0]);
  line(polygon.map(([x,y])=>[centre[0]+(x-centre[0])*.83-1,centre[1]+(y-centre[1])*.8-3]),'#c4c3ab',2,{opacity:.38});
}
for(const [x,z,h,r,n] of bank.clumps) {
  for(let k=0;k<n*2;k++){
    const a=X(x+(rand()-.5)*r*2),b=Y(z+(rand()-.5)*r*1.06);
    const t=rand()*Math.PI*2,w=2+rand()*4,d=10+rand()*h*18;
    const p=[Math.cos(t),Math.sin(t)];
    const points=[[a-p[1]*w,b+p[0]*w],[a+p[0]*d,b+p[1]*d],[a+p[1]*w,b-p[0]*w]];
    line(points,'#405847',1.2,{fill:['#a6934e','#bdac66','#cbbc78','#6e884f','#789559'][k%5]});
  }
}
for(const [i,b] of beats.entries()){
  const [a,bz]=eye(b),m=stations[i],end=pt([m.x,m.z]);
  line([[a,bz],end],muted,2.5,{'stroke-dasharray':'10 11',opacity:.75});
}
for(const s of stations){
  const x=X(s.x),y=Y(s.z);
  line([[x,231],[x,y-41]],bg,5,{opacity:.74});
  line([[x,231],[x,y-41]],ink,2.25);
  box(x-94,170,188,65,bg,32,{stroke:'#9eafa7','stroke-width':2});
  label(x-68,214,num(s.id),34,gold,'start',700);
  label(x+26,214,s.crest,34,ink,'middle',600);
}
pic('overhead.png',X(overhead.left),Y(overhead.top),22*102,6*102);
const sx=X(strike[0]),sy=Y(strike[2]);
dot(sx,sy,30,'none',{stroke:teal,'stroke-width':3});
dot(sx,sy,15,'none',{stroke:teal,'stroke-width':4});
dot(sx,sy,5,teal);
line([[sx+23,sy+20],[sx+66,sy+63],[sx+112,sy+63]],teal,3);
label(sx+165,sy+73,'2 号喙尖落点',29,teal,'start',600);
const reedX=X(6.01),reedY=Y(2.00);
line([[reedX,reedY],[reedX-42,reedY+58],[reedX-72,reedY+58]],ink,2);
label(reedX-83,reedY+68,'芦苇遮挡',29,ink,'end',500);
line(path.map(eye),bg,12,{opacity:.70});
line(path.map(eye),gold,6);
for(const t of [1.03,3.45,5.83,8.55,11.44,12.60]){
  const i=Math.round(t*24),[x,y]=eye(path[i]),[a,b]=eye(path[i+1]);
  const angle=Math.atan2(b-y,a-x)*180/Math.PI;
  el('path',{d:'M-15 -13 L15 0 L-15 13 L-9 0 Z',fill:gold,stroke:bg,'stroke-width':1.6,
    transform:'translate('+x+','+y+') rotate('+angle+')'});
}
for(const [i,b] of beats.entries()){
  const [x,y]=eye(b);
  dot(x,y,14,bg,{stroke:gold,'stroke-width':5});
  const [dx,dy]=[[-75,-25],[0,62],[0,62],[0,62],[45,76]][i];
  label(x+dx,y+dy,b.t.toFixed(2)+' s',31,gold,'middle',700,{stroke:bg,'stroke-width':7,'paint-order':'stroke fill'});
}
const [start,end]=[eye(path[0]),eye(path.at(-1))];
dot(...start,15,gold,{stroke:bg,'stroke-width':4});
label(start[0]+36,start[1]+11,'起镜  0 s',31,gold,'start',700);
dot(...end,14,gold,{stroke:bg,'stroke-width':4});
label(end[0]+28,end[1]+10,'收镜  '+duration.toFixed(1)+' s',30,gold,'start',700);
label(49,1149,'俯视图',30,muted);
label(W-50,1149,'静态占位   /   时间为镜头经过各站的参考点',27,muted,'end');
nodes.push('</g>');
const width=416, gap=8;
for(const [i,b] of beats.entries()){
  const x=16+(width+gap)*i;
  pic(frame(b.t),x,1204,width,width*9/16);
  label(x+10,1475,num(i)+'   '+stations[i].crest,29,ink,'start',600);
  label(x+width-10,1475,b.t.toFixed(2)+' s',27,gold,'end',500);
}
nodes.push('</svg>');
const svg=join(dir,'plan.svg');
writeFileSync(svg,nodes.join('\n'));
