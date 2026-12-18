import {build} from 'esbuild';
import {writeFile,mkdir} from 'node:fs/promises';
const packed=await build({entryPoints:['src/reach/route.ts'],bundle:true,write:false,format:'esm'});
const {reachCameraAt,REACH_MARK,REACH_FLIGHT,REACH_YOUNG,REACH_DARK,REACH_RUNTIME}=await import('data:text/javascript;base64,'+Buffer.from(packed.outputFiles[0].contents).toString('base64'));
const sx=x=>70+(x+43)*9.9, sy=z=>106+(z+27)*10.62;
const xy=(x,z)=>sx(x).toFixed(1)+','+sy(z).toFixed(1);
const path=(nodes)=>nodes.map(([x,z],i)=>(i?'L ':'M ')+xy(x,z)).join(' ');
const pts=(items)=>items.map(a=>xy(...a)).join(' ');
const landSouth=[[-44,13],[-37.2,11.1],[-34.1,10.25],[-29.5,10.55],[-27.8,11.65],[-25.4,15.6],[-23.4,19.4],[-21,21.28],[-17.3,21.05],[-14,19.3],[-11,17.16],[-6.8,15.2],[-.8,15.62],[3.8,14.6],[7.1,12.8],[11.3,10.9],[13.4,10.82],[20.4,13.09],[25.5,15.45],[33.9,17.66],[43.1,18.24],[50.7,21.8],[60,23.7],[60,24.9],[-44,24.9]];
const landNorth=[[-44,-17.2],[-37,-17.4],[-26.3,-16.3],[-18.5,-15.7],[-12,-14.96],[-5.3,-13.45],[1.8,-14.45],[7.6,-11.7],[10.2,-9.72],[14.2,-8.54],[15.72,-8.42],[17.7,-9.6],[19.2,-9.51],[21.54,-8.11],[23,-8.26],[26.3,-8.74],[29.4,-9.34],[32,-9.9],[36.7,-10.61],[38.65,-12.08],[41.45,-18.6],[44.2,-23.25],[50.4,-26.7],[60,-27],[-44,-27]];
const stones=[[-24.5,14.2],[-22.65,12.9],[-20.50,13.5],[-18.43,15.18],[-19.05,16.53],[-21.9,17.15],[-24.3,16.1]];
const island=[[7.4,3.0],[8.83,2.36],[10.54,2.0],[12.43,3.15],[12.61,4.5],[10.85,5.9],[8.42,5.13]];
const covePen=[[15.6,-7.4],[17.1,-8.37],[19.38,-9.15],[20.02,-7.08],[18.69,-5.67],[17.33,-5.55]];
const sandbar=[[26.3,-12.65],[28.55,-11.91],[30.65,-12.52],[33.4,-13.0],[34.5,-14.89],[32.9,-15.4],[29.12,-14.83]];
const pin=(n,label,x,z,off=[10,-9])=>`<circle cx="${sx(x)}" cy="${sy(z)}" r="12" fill="#f6e3b9" stroke="#0a2832" stroke-width="2"/><text x="${sx(x)}" y="${sy(z)+4.5}" text-anchor="middle" class="number">${n}</text><text x="${sx(x)+off[0]}" y="${sy(z)+off[1]}" class="label">${label}</text>`;
const label=(n,x,z,tx=0,ty=0)=>`<text x="${sx(x)+tx}" y="${sy(z)+ty}" class="label">${n}</text>`;
const route=[];
for(let t=0;t<=REACH_RUNTIME;t+=.74){const [x,,z]=reachCameraAt(t).eye;route.push([x,z]);}
const check=[0,34,68,82,104,124.6,143,153,176,195.2,209.4,233,251,272,REACH_RUNTIME];
const bend=(t)=>{const [x,,z]=reachCameraAt(t).eye;return `<circle cx="${sx(x)}" cy="${sy(z)}" r="3.9" fill="#ecffcc" stroke="#23353b" stroke-width="1"/><text x="${sx(x)+4}" y="${sy(z)-6}" class="times">${t}</text>`};
const bridge=[[[8.13,10.81],[9.37,11.23],[13.92,2.31],[12.65,1.95]],[[9.10,8.12],[10.1,8.48],[9.93,7.8],[8.87,7.65]]];
const aliases=[[1,'柳根静看',REACH_MARK.willow,[17,23]],['褐','孤浅滩初见',REACH_MARK.youngWest,[14,18]],[4,'桥岛慢镜',REACH_MARK.bridgeWing,[14,5]],[5,'背风亮鱼',REACH_MARK.coveFish,[15,3]],[3,'成年伏走',REACH_MARK.adultStart,[-22,31]],['褐','落向北岸',REACH_MARK.youngStart,[-57,-19]]];
const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1150 790" role="img" aria-label="沿水宽河段演员与一镜路线">
<style>.t{font: bold 29px system-ui,sans-serif;fill:#e8eedb}.sub{font:14px system-ui,sans-serif;fill:#aebbad}.label{font:13px system-ui,sans-serif;font-weight:600;fill:#eef0d6;paint-order:stroke;stroke:#243d3d;stroke-width:3px;stroke-linejoin:round}.times{font:11px ui-monospace,monospace;fill:#fcffe1;paint-order:stroke;stroke:#2e4544;stroke-width:2.8px}.number{font:bold 12px system-ui,sans-serif;fill:#213842}</style>
<rect width="1150" height="790" fill="#152b32"/><text x="62" y="45" class="t">沿水 · 新河段演员分布与连续机位</text><text x="64" y="73" class="sub">4:41 审阅 · Y=0 水位 · 下游为 +X · 地表轮廓是调度示意，放行看真实 3D 帧</text>
<rect x="48" y="98" width="1064" height="548" rx="8" fill="#21434c" stroke="#58736b"/>
<polygon points="${pts(landSouth)}" fill="#596044" stroke="#8f9665" stroke-width="1.6"/><polygon points="${pts(landNorth)}" fill="#414e3e" stroke="#84926d" stroke-width="1.5"/>
<polygon points="${pts(stones)}" fill="#71765c" stroke="#a1a482" stroke-width="1.4"/><polygon points="${pts(island)}" fill="#676d60" stroke="#b5ad85" stroke-width="1.2"/>
<polygon points="${pts(sandbar)}" fill="#6f735a" stroke="#b3a87b" stroke-width="1.2"/>
<polygon points="${pts(covePen)}" fill="#666c51" stroke="#a6a176" stroke-width="1.2"/>
${bridge.map(p=>`<polygon points="${pts(p)}" fill="#ac8460" stroke="#dbc196" stroke-width="1.2"/>`).join('')}
<path d="${path([[-14,12],[-9,10],[-2,7],[8,3],[12,-1],[21,-3],[30,-4],[43,-3],[55,-1]])}" fill="none" stroke="#6da8b5" stroke-width="2" stroke-dasharray="4 5" opacity=".67"/>
<path d="${path([REACH_MARK.youngWest,...REACH_FLIGHT.way,REACH_MARK.youngStart].map((v)=>[v[0],v[2]]))}" fill="none" stroke="#b6c0cb" stroke-width="2.0" stroke-dasharray="3 7"/>
<path d="${path(REACH_YOUNG.map(v=>[v[1],v[3]]))}" fill="none" stroke="#e1bb79" stroke-width="3" stroke-dasharray="6 5"/>
<path d="${path(REACH_DARK.map(v=>[v[1],v[3]]))}" fill="none" stroke="#c995a0" stroke-width="3" stroke-dasharray="7 4"/>
<path d="${path(route)}" fill="none" stroke="#d6f3c4" stroke-width="3.2" opacity=".96"/>
${check.map(bend).join('')}
${aliases.map(([i,n,m,p])=>pin(i,n,m[0],m[2],p)).join('')}
${label('空水弯 · 实体岸线抽样 27.7–30.6',-11,-5.8,-30,-15)}
${label('泥支汊 · 摄影先越沟看远端 3，再贴近',23,-19.3,-11,-10)}
${label('无近鸟的新水口',44,1.7,-23,2)}
${label('隔沟让褐羽与成年交替，不走同一根石脊',30,-21.4,-25,-3)}
<text x="68" y="691" class="sub">—— 连续摄像机路线（数字为片内秒）</text><text x="362" y="691" class="sub" fill="#edcc9f">– – 褐羽可走线</text><text x="568" y="691" class="sub" fill="#d29ca9">– – 成年伏身及后续走线</text><text x="824" y="691" class="sub" fill="#b6c0cb">· · 褐羽画外越河</text>
<text x="68" y="726" class="sub">空水弯和片尾没有近鸟。旧片段的羽衣与动作可以沿用，不重用旧沙嘴的位置。走位、接触和首次见鱼须看片复核。</text>
<text x="68" y="752" class="sub">比例：每 10 场景单位约为 99 个图面像素。高低机位另见逐拍表；这张图只画 X/Z 位置。</text>
</svg>`;
await mkdir('artifacts',{recursive:true});
await writeFile('artifacts/夜鹭-宽河段-演员分布与连续机位.svg',svg);
