import {readFileSync,writeFileSync} from 'node:fs';
const G=JSON.parse(readFileSync('graph.json'));
const cfg={wide:{W:1360,H:570,text:[0,0,640,255],k:3.3,min:6,ch:8.4,lh:19,L:210,pre:12},narrow:{W:358,H:560,text:null,k:2.1,min:4.5,ch:6.9,lh:15,L:95,pre:8}}[process.argv[2]];
let s=+process.argv[3]||1; const rnd=()=>{s=(s*1664525+1013904223)>>>0;return s/2**32};
const {W,H,text,k,min,ch,lh,L,pre}=cfg;
const N=G.nodes.map(n=>({...n,r:n.group==='preset'?pre:Math.max(min,k*Math.sqrt(n.rules||0))}));
const ix=Object.fromEntries(N.map((n,i)=>[n.id,i]));
const E=G.edges.map(e=>[ix[e.a],ix[e.b],e.n]);
const inc=N.map((_,i)=>E.map((e,j)=>e[0]===i||e[1]===i?j:-1).filter(j=>j>=0));
for(const n of N){n.x=W*(.05+.9*rnd());n.y=H*(.05+.9*rnd());}
const w=n=>n.id==='ts'&&true?n.r*2:n.name.length*ch;
const box=n=>n.id==='ts'?[n.x-n.r,n.y-n.r,n.x+n.r,n.y+n.r]:[Math.min(n.x-n.r,n.x-w(n)/2),n.y-n.r,Math.max(n.x+n.r,n.x+w(n)/2),n.y+n.r+lh+3];
const cross=(a,b,c,d)=>{const o=(p,q,r)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);return o(a,b,c)*o(a,b,d)<0&&o(c,d,a)*o(c,d,b)<0};
const segd=(p,a,b)=>{const dx=b.x-a.x,dy=b.y-a.y;let t=((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1);t=Math.max(0,Math.min(1,t));return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy)};
function costNode(i){const n=N[i];let c=0;const b=box(n);const p=W>500?10:4;
 c+=(Math.max(0,p-b[0])+Math.max(0,b[2]-W+p)+Math.max(0,p-b[1])+Math.max(0,b[3]-H+p))*3;
 if(text){const ox=Math.min(b[2],text[2])-Math.max(b[0],text[0]),oy=Math.min(b[3],text[3])-Math.max(b[1],text[1]);if(ox>0&&oy>0)c+=300+Math.min(ox,oy)*6;}
 for(let j=0;j<N.length;j++)if(j!==i){const m=N[j],q=box(m);const g=W>500?14:5;const ox=Math.min(b[2],q[2])-Math.max(b[0],q[0])+g,oy=Math.min(b[3],q[3])-Math.max(b[1],q[1])+g;if(ox>0&&oy>0)c+=60+Math.min(ox,oy)*8;const d=Math.hypot(n.x-m.x,n.y-m.y);c+=(W>500?2600:700)/(d+10);}
 // edges of others passing over me
 const lab={x:n.x,y:n.y+n.r+lh/2+2};
 for(const e of E)if(e[0]!==i&&e[1]!==i){const a=N[e[0]],z=N[e[1]];const d=segd(n,a,z);if(d<n.r+7)c+=35+(n.r+7-d)*2;if(n.id!=='ts'){const l=w(n)/2;for(const o of[-.7,0,.7])if(segd({x:lab.x+o*l,y:lab.y},a,z)<lh*.55)c+=11;}}
 return c;}
function costEdge(j){const[a,b,n]=E[j];const A=N[a],B=N[b];let c=Math.abs(Math.hypot(A.x-B.x,A.y-B.y)-L*(.7+.06*(A.r)/3.3))*.1;
 if(text){for(const t of[.2,.35,.5,.65,.8]){const x=A.x+(B.x-A.x)*t,y=A.y+(B.y-A.y)*t;if(x<text[2]&&y<text[3])c+=60;}}
 for(const e of E)if(e[0]!==a&&e[1]!==b&&cross(A,B,N[e[0]],N[e[1]]))c+=7;
 for(let i=0;i<N.length;i++)if(i!==a&&i!==b){const m=N[i];const d=segd(m,A,B);if(d<m.r+7)c+=35+(m.r+7-d)*2;if(m.id!=='ts'){const l=w(m)/2;for(const o of[-.7,0,.7])if(segd({x:m.x+o*l,y:m.y+m.r+lh/2+2},A,B)<lh*.55)c+=11;}}
 return c;}
const local=i=>costNode(i)+inc[i].reduce((t,j)=>t+costEdge(j),0);
const I=+process.argv[4]||120000;
for(let t=0;t<I;t++){const f=1-t/I;const T=60*f*f+.05;const i=Math.floor(rnd()*N.length),n=N[i];const c0=local(i),x=n.x,y=n.y;
 if(rnd()<.12){const j=Math.floor(rnd()*N.length),m=N[j];if(j===i)continue;const b0=c0+local(j);const mx=m.x,my=m.y;n.x=mx;n.y=my;m.x=x;m.y=y;const c1=local(i)+local(j);if(c1>b0&&rnd()>Math.exp((b0-c1)/T)){n.x=x;n.y=y;m.x=mx;m.y=my;}continue;}
 const S=(W*.35)*f+4;n.x+=(rnd()-.5)*S;n.y+=(rnd()-.5)*S*Math.max(.6,H/W);const c1=local(i);if(c1>c0&&rnd()>Math.exp((c0-c1)/T)){n.x=x;n.y=y;}}
let tot=N.reduce((t,_,i)=>t+costNode(i),0)+E.reduce((t,_,j)=>t+costEdge(j),0);
console.log(JSON.stringify({seed:+process.argv[3],tot:Math.round(tot),pos:Object.fromEntries(N.map(n=>[n.id,[Math.round(n.x),Math.round(n.y),+n.r.toFixed(1)]]))}));
