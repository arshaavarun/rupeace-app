/*! Copyright (c) 2026 RuPeace. All rights reserved. This code is not open source: copying, changing, redistributing or reusing it, in whole or in part, is not allowed without written permission. */
/* RuPeace: real water in a small vessel, for the helper's bubble (core/phone-bubble.js): what falls back into a button after a tap (owner, 30 Dec 2026:
   "more realistic.. look up how to handle the flows"). A FLIP fluid: about 2,000 particles carry the water, a grid keeps it from being squeezed, trapped air
   is let out little by little, and the surface is the line drawn round the particles. The same every time (its own seed). y goes down.
   Working it out takes longer than showing it, so it is never done while it shows: the bubble waits for a tap, and meanwhile a worker (this same file, off the
   screen's own thread) turns the whole splash into ready pictures.
     App.tank.bake(q)  -> a promise of {L, frames: [{p, th, hn, w1, w0, d}]}, or null when this phone cannot; q: {w, h, r, cx, up}: the button's size, its corner,
                          where the water comes in, and from below (up) or above. One picture every STEP ms, from the first drop to OUT
   Tests: google/test/bubble.js */
(function () {
'use strict';
const TANK=(b,rad,o)=>{
  rad=Math.min(rad,b.w/2,b.h/2);const A=b.w*b.h-(4-Math.PI)*rad*rad,h=Math.sqrt(A/(o.cells||1000)),nx=Math.ceil(b.w/h)+6,ny=Math.ceil(b.h/h)+6,ox=b.l+b.w/2-nx*h/2,oy=b.t+b.h/2-ny*h/2,n=nx*ny,ih=1/h,R=.3*h,mx=b.l+b.w/2,my=b.t+b.h/2,hw=b.w/2-rad,hh=b.h/2-rad;
  let seed=7;const rnd=()=>((seed=(seed*16807)%2147483647)/2147483647);
  const sdf=(x,y)=>{const a=Math.abs(x-mx)-hw,c=Math.abs(y-my)-hh,p=Math.max(a,0),q=Math.max(c,0);return Math.sqrt(p*p+q*q)+Math.min(Math.max(a,c),0)-rad};
  const F=()=>new Float32Array(n),u=F(),v=F(),pu=F(),pv=F(),du=F(),dv=F(),s=F(),D=F(),type=new Uint8Array(n);
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)s[i*ny+j]=sdf(ox+(i+.5)*h,oy+(j+.5)*h)<.3*h?1:0;
  const rest=1/(4*R*R*.866)*h*h,want=Math.round(A/(4*R*R*.866)*(o.full||.97)),X=new Float32Array(want+900),Y=X.slice(),U=X.slice(),V=X.slice();let N=0,row=0,T=0;
  /* pour: rows of water come in at the opening, as wide as the column outside */
  const gush=Math.round(want*(o.share||.6)),H=b.h,sp0=o.v||Math.sqrt(2*o.g*H*(o.climb||1.25)),wide=t=>o.r*Math.sqrt(Math.max(.04,1-t*t))*Math.sqrt(Math.min(1,.12+t/.09));let seg=0,poured=0;
  /* the gush: rows come in at the opening, thick first and thinner towards the tail; then the rest wells up from inside the water, so it never looks poured twice */
  const pour=dt=>{if(poured<gush){row+=sp0*dt/(2*R*.9);while(row>=1&&poured<gush){row--;const w=wide(poured/gush),k=Math.max(2,Math.floor(w/R));for(let i=0;i<k&&poured<gush;i++,poured++){X[N]=o.cx-w+(i+.5+(rnd()-.5)*.3)*2*w/k;Y[N]=(o.up?b.t+b.h-R*1.2:b.t+R*1.2)+(o.up?-1:1)*row*2*R;U[N]=(X[N]-o.cx)/o.r*sp0*.06;V[N]=(o.up?-1:1)*sp0;N++}}if(poured>=gush)seg=T}
    if(N>=gush*(o.from||.55)&&N<want){if(!w0)w0=T;well+=(want-gush)*dt/(o.well||.24);let tries=0,mt=b.t;while(well>=1&&N<want&&tries++<400){const q=Math.floor(rnd()*N);if(Y[q]<b.t+H*.6)continue;tries=0;well--;X[N]=X[q]+(rnd()-.5)*R;Y[N]=Y[q]+(rnd()-.5)*R;U[N]=U[q];V[N]=V[q];N++}}};let well=0,w0=0;
  const first=new Int32Array(n+1),ids=new Int32Array(X.length);
  const sort=()=>{first.fill(0);for(let i=0;i<N;i++)first[cell(X[i],Y[i])]++;let a=0;for(let i=0;i<n;i++){a+=first[i];first[i]=a}first[n]=a;for(let i=0;i<N;i++)ids[--first[cell(X[i],Y[i])]]=i};
  const ci=(x)=>Math.max(0,Math.min(nx-1,Math.floor((x-ox)*ih))),cj=y=>Math.max(0,Math.min(ny-1,Math.floor((y-oy)*ih))),cell=(x,y)=>ci(x)*ny+cj(y);
  const apart=()=>{const m=2*R,m2=m*m;for(let k=0;k<2;k++){sort();for(let i=0;i<N;i++){const a=ci(X[i]),c=cj(Y[i]);for(let p=Math.max(a-1,0);p<=Math.min(a+1,nx-1);p++)for(let q=Math.max(c-1,0);q<=Math.min(c+1,ny-1);q++){const z=p*ny+q;for(let e=first[z];e<first[z+1];e++){const j=ids[e];if(j===i)continue;const dx=X[j]-X[i],dy=Y[j]-Y[i],d2=dx*dx+dy*dy;if(d2>m2||d2===0)continue;const d=Math.sqrt(d2),f=.5*(m-d)/d;X[i]-=dx*f;Y[i]-=dy*f;X[j]+=dx*f;Y[j]+=dy*f}}}}};
  const walls=()=>{for(let i=0;i<N;i++){const d=sdf(X[i],Y[i])+R*.6;if(d>0){const e=.05*h,gx=sdf(X[i]+e,Y[i])-sdf(X[i]-e,Y[i]),gy=sdf(X[i],Y[i]+e)-sdf(X[i],Y[i]-e),l=Math.hypot(gx,gy)||1,a=gx/l,c=gy/l;X[i]-=a*d;Y[i]-=c*d;const w=U[i]*a+V[i]*c;if(w>0){U[i]-=w*a;V[i]-=w*c}}}};
  const each=(x,y,sx,sy,f)=>{const gx=Math.max(h,Math.min((nx-1)*h,x-ox))-sx,gy=Math.max(h,Math.min((ny-1)*h,y-oy))-sy,i=Math.min(Math.floor(gx*ih),nx-2),j=Math.min(Math.floor(gy*ih),ny-2),a=gx*ih-i,c=gy*ih-j,z=i*ny+j;f(z,(1-a)*(1-c),(z+ny),a*(1-c),(z+ny+1),a*c,(z+1),(1-a)*c)};
  const toGrid=()=>{pu.set(u);pv.set(v);u.fill(0);v.fill(0);du.fill(0);dv.fill(0);for(let i=0;i<n;i++)type[i]=s[i]?1:2;for(let i=0;i<N;i++){const c=cell(X[i],Y[i]);if(type[c]===1)type[c]=0}
    for(let i=0;i<N;i++){each(X[i],Y[i],0,h/2,(a,A,b,B,c,C,d,E)=>{const q=U[i];u[a]+=q*A;du[a]+=A;u[b]+=q*B;du[b]+=B;u[c]+=q*C;du[c]+=C;u[d]+=q*E;du[d]+=E});each(X[i],Y[i],h/2,0,(a,A,b,B,c,C,d,E)=>{const q=V[i];v[a]+=q*A;dv[a]+=A;v[b]+=q*B;dv[b]+=B;v[c]+=q*C;dv[c]+=C;v[d]+=q*E;dv[d]+=E})}
    for(let i=0;i<n;i++){if(du[i]>0)u[i]/=du[i];if(dv[i]>0)v[i]/=dv[i]}
    for(let i=1;i<nx;i++)for(let j=1;j<ny;j++){const c=i*ny+j;if(!s[c]||!s[c-ny])u[c]=0;if(!s[c]||!s[c-1])v[c]=0}pu.set(u);pv.set(v);
    D.fill(0);for(let i=0;i<N;i++)each(X[i],Y[i],h/2,h/2,(a,A,b,B,c,C,d,E)=>{D[a]+=A;D[b]+=B;D[c]+=C;D[d]+=E})};
  /* trapped air: every pocket is one body of air that pushes back evenly, so it floats up; it is let out little by little as the water rises */
  const lab=new Int16Array(n),stack=[];
  const pockets=dt=>{const out=[];if(!seg)return out;lab.fill(0);let k=0,tot=0;for(let c=0;c<n;c++){if(type[c]!==1||lab[c])continue;k++;const cells=[];stack.push(c);lab[c]=k;while(stack.length){const q=stack.pop();cells.push(q);for(const e of [q-ny,q+ny,q-1,q+1])if(type[e]===1&&!lab[e]){lab[e]=k;stack.push(e)}}
      const f=[];for(const q of cells){if(type[q-ny]===0)f.push(q,0,-1);if(type[q+ny]===0)f.push(q+ny,0,1);if(type[q-1]===0)f.push(q,1,-1);if(type[q+1]===0)f.push(q+1,1,1)}if(f.length&&cells.length>1){tot+=cells.length;out.push({f,a:cells.length})}}
    const left=Math.max(.05,(o.well||.24)+(o.close||.1)-(T-w0));for(const p of out)p.to=-p.a*h/left;return out};
  const solve=dt=>{const air=pockets(dt);for(let k=0;k<(o.it||120);k++){for(let i=1;i<nx-1;i++)for(let j=1;j<ny-1;j++){const c=i*ny+j;if(type[c]!==0)continue;const a=s[c-ny],e=s[c+ny],t=s[c-1],w=s[c+1],q=a+e+t+w;if(!q)continue;let d=u[c+ny]-u[c]+v[c+1]-v[c];const z=D[c]-rest;if(z>0)d-=z*o.k;const p=-d/q*(o.w||1.88);u[c]-=a*p;u[c+ny]+=e*p;v[c]-=t*p;v[c+1]+=w*p}
     for(const b of air){const f=b.f;let d=0;for(let i=0;i<f.length;i+=3)d+=f[i+2]*(f[i+1]?v:u)[f[i]];const p=(b.to-d)/(f.length/3)*(o.wb||1);for(let i=0;i<f.length;i+=3)(f[i+1]?v:u)[f[i]]+=f[i+2]*p}}};
  const back=()=>{const get=(f,p,g,x,y,sx,sy,old)=>{let z=0;each(x,y,sx,sy,(a,A,b,B,c,C,d,E)=>{const m=g[a]>0?A:0,q=g[b]>0?B:0,r=g[c]>0?C:0,t=g[d]>0?E:0,W=m+q+r+t;if(W>0){const pic=(m*f[a]+q*f[b]+r*f[c]+t*f[d])/W,cor=(m*(f[a]-p[a])+q*(f[b]-p[b])+r*(f[c]-p[c])+t*(f[d]-p[d]))/W;z=PIC*pic+(1-PIC)*(old+cor)}else z=old});return z};
    for(let i=0;i<N;i++){U[i]=get(u,pu,du,X[i],Y[i],0,h/2,U[i]);V[i]=get(v,pv,dv,X[i],Y[i],h/2,0,V[i])}};
  if(!o.k)o.k=h*14;const PIC=o.pic||.2;
  const drag=o.drag||0;
  const one=dt=>{pour(dt);for(let i=0;i<N;i++){V[i]+=o.g*dt;if(drag){const q=1/(1+drag*dt*Math.hypot(U[i],V[i])/((b.w+2*b.h)/3)*((o.up?0:Y[i]>b.t+b.h*.55)||seg?1:0));U[i]*=q;V[i]*=q}X[i]+=U[i]*dt;Y[i]+=V[i]*dt}apart();walls();toGrid();solve(dt);back();T+=dt};
  /* the surface: how full each spot is compared with a full vessel, and the half-way line round it */
  const m=2,gx=nx*m+1,gy=ny*m+1,st=h/m,kr=1.55*h,full=new Float32Array(gx*gy),fld=new Float32Array(gx*gy);
  const splat=(f,x,y)=>{const a=(x-ox)/st,c=(y-oy)/st,r=kr/st;for(let i=Math.max(0,Math.ceil(a-r));i<=Math.min(gx-1,a+r);i++)for(let j=Math.max(0,Math.ceil(c-r));j<=Math.min(gy-1,c+r);j++){const q=1-((i-a)*(i-a)+(j-c)*(j-c))/(r*r);if(q>0)f[i*gy+j]+=q*q*q}};
  for(let y=b.t,k=0;y<b.t+b.h+R;y+=2*R*.866,k++)for(let x=b.l+(k%2)*R;x<b.l+b.w+R;x+=2*R)if(sdf(x,y)<=-R*.5)splat(full,x,y);
  let mxf=0;for(const q of full)mxf=Math.max(mxf,q);
  const path=(add,cut)=>{fld.fill(0);for(let i=0;i<N;i++)splat(fld,X[i],Y[i]);const L=cut||.5;for(let i=0;i<fld.length;i++){const a=(i/gy|0),c=i%gy;fld[i]=a<1||c<1||a>gx-2||c>gy-2||full[i]<mxf*.06?0:fld[i]/full[i]+(add||0)}
    /* a light blur, so the line is water and not grains */
    const g=fld.slice();for(let i=1;i<gx-1;i++)for(let j=1;j<gy-1;j++){const c=i*gy+j;if(full[c]<mxf*.06)continue;let a=0,w=0;for(let p=-1;p<2;p++)for(let q=-1;q<2;q++){const e=c+p*gy+q;if(full[e]<mxf*.06)continue;const z=(p?1:2)*(q?1:2);a+=g[e]*z;w+=z}fld[c]=a/w}
    const next=new Map(),P=new Map(),pt=(i,j,d)=>{const id=(i*gy+j)*2+d;if(!P.has(id)){const a=fld[i*gy+j],c=d?fld[i*gy+j+1]:fld[(i+1)*gy+j],t=(L-a)/(c-a);P.set(id,[ox+(i+(d?0:t))*st,oy+(j+(d?t:0))*st])}return id};
    const go=(a,c)=>{let l=next.get(a);if(!l)next.set(a,l=[]);l.push(c)};
    for(let i=0;i<gx-1;i++)for(let j=0;j<gy-1;j++){const a=fld[i*gy+j]>L,e=fld[(i+1)*gy+j]>L,c=fld[(i+1)*gy+j+1]>L,d=fld[i*gy+j+1]>L,k=a*1+e*2+c*4+d*8;if(!k||k===15)continue;const t=()=>pt(i,j,0),r=()=>pt(i+1,j,1),w=()=>pt(i,j+1,0),l=()=>pt(i,j,1);
     switch(k){case 1:go(l(),t());break;case 2:go(t(),r());break;case 3:go(l(),r());break;case 4:go(r(),w());break;case 5:go(l(),t());go(r(),w());break;case 6:go(t(),w());break;case 7:go(l(),w());break;case 8:go(w(),l());break;case 9:go(w(),t());break;case 10:go(t(),r());go(w(),l());break;case 11:go(w(),r());break;case 12:go(r(),l());break;case 13:go(r(),t());break;case 14:go(t(),l());break}}
    let d='';const f=z=>z.toFixed(2);for(const [z] of next){while(next.get(z).length){const w=[];let c=z;while(next.has(c)&&next.get(c).length){w.push(P.get(c));c=next.get(c).pop()}
      if(w.length<5)continue;let q=w;for(let k=0;k<2;k++)q=q.map((p,i)=>{const a=q[(i+q.length-1)%q.length],e=q[(i+1)%q.length];return [(a[0]+2*p[0]+e[0])/4,(a[1]+2*p[1]+e[1])/4]});
      for(let i=0;i<q.length;i++){const p=q[i],e=q[(i+1)%q.length],X0=(p[0]+e[0])/2,Y0=(p[1]+e[1])/2;d+=i?'Q'+f(p[0])+' '+f(p[1])+' '+f(X0)+' '+f(Y0):'M'+f(X0)+' '+f(Y0)}d+='Z'}}return d};
  return {step(ms){const dt=o.dt||1/240;while(T*1000<ms)one(dt)},path,get n(){return N},want,h,A,level:()=>N/want,get end(){return seg},get p(){return poured/gush},girth(dep){const y0=o.up?b.t+b.h-dep:b.t+dep;let m=0,c=0;for(let i=0;i<N;i++)if(Math.abs(Y[i]-y0)<2.2*R){const q=Math.abs(X[i]-o.cx);if(q<o.r*1.25){c++;if(q>m)m=q}}return c>2?m+R*.7:0},wide,L:gush*4*R*R*.9/(1.62*o.r)}};
/* the whole splash as pictures. p: how much of the gush is in; th: how much the stream outside is drawn in; hn, w0, w1: the first bit under the opening; d: the water */
const STEP = 1000 / 60, SPAN = 720, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ss = k => k * k * (3 - 2 * k), lp = (a, b, k) => a + (b - a) * k;
const opts = q => Object.assign({ cx: q.cx, r: Math.max(8, Math.min(q.w > 200 ? 44 : 24, q.w * .21)), up: !!q.up, g: 85 * q.h, cells: 700 },
  q.up ? { share: .58, climb: .55, well: .3, drag: 6 } : { share: .6, climb: .7, well: .28, drag: 5, pic: .25 });
/* how wide the stream is at q of its length, round at its end */
const widthAt = k => q => { const e = clamp((q - .55) / .45, 0, 1); return lp(k.wide(q), Math.max(k.wide(q), k.wide(.55) * .8), ss(e)) * Math.sqrt(1 - e * e); };
const frames = q => {
  if (!(q && q.w >= 16 && q.h >= 16 && q.w <= 1200 && q.h <= 400)) return null;
  const k = TANK({ l: 0, t: 0, w: q.w, h: q.h }, clamp(q.r || 20, 4, 60), opts(q)), wid = widthAt(k), out = []; let thin = 1, full = null;
  for (let t = 0; t <= SPAN; t += STEP) {
    if (t) k.step(t);
    const p = k.p, hn = Math.min(p * k.L * .85, k.h * 3.2);
    if (p > .1 && p < 1) { const g = k.girth(hn), f = g ? Math.min(1, g / wid(p)) : 1; thin = lp(thin, f, .45); }
    if (k.level() >= 1 && full === null) full = t;
    const w0 = wid(p) * thin, w1 = p > .1 ? Math.max(1, (k.girth(hn) || w0) * .97) : wid(Math.max(0, p - hn / k.L));
    out.push({ p, th: thin, hn, w0, w1, d: t ? k.path(full === null ? 0 : .6 * clamp((t - full) / 170, 0, 1)) : '' });
  }
  return { L: k.L, frames: out };
};

if (typeof module !== 'undefined' && module.exports) { module.exports = { TANK, frames, widthAt, opts, STEP, SPAN }; return; }
if (typeof document === 'undefined') { self.onmessage = e => { let r = null; try { r = frames(e.data.q); } catch (x) { r = null; } self.postMessage({ id: e.data.id, r }); }; return; }   // the worker

const App = window.App, src = (document.currentScript || {}).src || '', kept = new Map(), asked = new Map();
let worker = null, dead = false, n = 0;
const end = () => { dead = true; asked.forEach(f => f(null)); asked.clear(); if (worker) worker.terminate(); worker = null; };   // no worker here: the plain way (core/phone-bubble.js)
const start = () => {
  if (worker || dead) return worker;
  try { worker = new Worker(src); worker.onmessage = e => { const f = asked.get(e.data.id); asked.delete(e.data.id); if (f) f(e.data.r); }; worker.onerror = end; } catch (e) { end(); }
  return worker;
};
/* a button's size is the same each time it is pointed at: its splash is kept, the last twelve sizes */
const bake = q => {
  const key = [q.w, q.h, q.r, q.cx].map(v => Math.round(v)).join('x') + (q.up ? 'u' : ''); if (kept.has(key)) return kept.get(key);
  const w = start(); if (!w) return Promise.resolve(null);
  const pr = new Promise(done => { const id = ++n; asked.set(id, done); w.postMessage({ id, q: { w: Math.round(q.w), h: Math.round(q.h), r: Math.round(q.r), cx: Math.round(q.cx), up: !!q.up } }); });
  kept.set(key, pr); if (kept.size > 12) kept.delete(kept.keys().next().value);
  return pr;
};
App.tank = { bake, STEP, SPAN, widthAt: r => { const wide = t => r * Math.sqrt(Math.max(.04, 1 - t * t)) * Math.sqrt(Math.min(1, .12 + t / .09)); return widthAt({ wide }); }, open: q => opts(q).r };
})();
