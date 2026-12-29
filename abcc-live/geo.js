/* page tracking for the per-page geometry + a living, breathing geometry layer */
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.navbtn');if(b&&b.dataset.view){document.body.dataset.geo=b.dataset.view;}});
(function(){
var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
var cv=document.createElement('canvas');cv.id='geoLive';
/* bottom-left corner only (per Red's call: "maybe bottom left"), well below the
   frosted glass text panels (z-index:2) so it never sits on top of writing again */
var m='radial-gradient(ellipse at 14% 86%,#000 0%,#000 30%,transparent 62%)';
cv.style.cssText='position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:1;opacity:.5;-webkit-mask-image:'+m+';mask-image:'+m;
document.body.appendChild(cv);
/* LOOP is a Fibonacci number (89), not 72 — the Codex's own measure, same spine as the
   8/13/21/34 spacing scale in style.css. The extra rest before the loop restarts reads as
   the Codex's "stillness/threshold" beat between cycles, not dead air. */
var g=cv.getContext('2d'),W,H,R,PI=Math.PI,P2=PI*2,LOOP=89;
function size(){W=cv.width=innerWidth;H=cv.height=innerHeight;R=Math.min(W,H)*.075;}
size();addEventListener('resize',size);
var spd=+((location.hash.match(/geo=(\d+)/)||[0,1])[1]);
function ease(x){x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);}
function seg(t,a,b){return ease((t-a)/(b-a));}
function spiral(cx,cy,sz,a0,dir,p,turns){var o=[];for(var u=0;u<=p;u+=.02){var r=sz*(1-u*.93),a=a0+dir*u*turns*P2;o.push([cx+r*Math.cos(a),cy+r*Math.sin(a)]);}return o;}
function arcp(cx,cy,r,p){var o=[];for(var u=0;u<=p;u+=.03){o.push([cx+r*Math.cos(u*P2),cy+r*Math.sin(u*P2)]);}return o;}
var cen=[[0,0]],i;
for(i=0;i<6;i++){cen.push([R*Math.cos(i*PI/3),R*Math.sin(i*PI/3)]);}
for(i=0;i<6;i++){cen.push([2*R*Math.cos(i*PI/3),2*R*Math.sin(i*PI/3)]);cen.push([R*1.732*Math.cos(i*PI/3+PI/6),R*1.732*Math.sin(i*PI/3+PI/6)]);}
function build(t){
  var L=[],k,a,p;
  for(k=0;k<cen.length;k++){p=seg(t,k*.35,k*.35+4);if(p>0)L.push(arcp(cen[k][0],cen[k][1],R,p));}
  p=seg(t,6,12);if(p>0){L.push(arcp(0,0,3*R,p));L.push(arcp(0,0,3.3*R,p));}
  p=seg(t,9,22);
  if(p>0){for(k=0;k<24;k++){a=k*P2/24+Math.sin(t*.5+k)*.04;var r0=3.4*R,r1=r0+R*(k%2?1.6:2.6)*p;L.push([[r0*Math.cos(a),r0*Math.sin(a)],[r1*Math.cos(a),r1*Math.sin(a)]]);}}
  p=seg(t,20,34);
  if(p>0){for(k=0;k<12;k++){a=k*P2/12+.13;var rr=3.4*R+R*2.6*seg(t,9,22),tx=rr*Math.cos(a),ty=rr*Math.sin(a),sz=R*.9;
    L.push(spiral(tx+sz*Math.cos(a),ty+sz*Math.sin(a),sz,a+PI,(k%2?1:-1),p,1.6));}}
  p=seg(t,30,44);
  if(p>0){var s=[1,-1],q;
    for(q=0;q<2;q++){var X=s[q];
      L.push(spiral(X*4.2*R,-2.6*R,2.4*R,q?0:PI,X>0?-1:1,p,1.35));
      L.push(spiral(X*3.4*R,2.7*R,1.7*R,q?0:PI,X>0?1:-1,p,1.2));
      L.push(spiral(X*.7*R,-3.3*R,.8*R,q?0:PI,X>0?1:-1,p,1.8));}
    L.push([[0,-2.2*R],[0,-2.2*R+5.4*R*p]]);}
  return L;
}
function stroke(L,al,z){g.lineWidth=1.1/z;g.strokeStyle='rgba(127,216,255,'+al+')';g.shadowColor='rgba(127,216,255,.9)';g.shadowBlur=10/z;g.beginPath();
  for(var i=0;i<L.length;i++){var l=L[i];if(l.length<2)continue;g.moveTo(l[0][0],l[0][1]);for(var j=1;j<l.length;j++)g.lineTo(l[j][0],l[j][1]);}g.stroke();}
var parts=null,pops=null,frozen=null;
function makeParts(){frozen=build(44);parts=[];pops=[];
  for(var i=0;i<frozen.length;i++){var l=frozen[i];for(var j=0;j<l.length;j+=2){var a=Math.random()*P2,v=R*(.2+Math.random()*1.2);
    parts.push({x:l[j][0],y:l[j][1],vx:Math.cos(a)*v,vy:Math.sin(a)*v-R*.2,d:Math.random()*8+(l[j][1]/(R*8)+.5)*2,life:1.2+Math.random()*2.4,s:.8+Math.random()*1.8});}}
  for(i=0;i<26;i++){var q=parts[Math.floor(Math.random()*parts.length)];pops.push({x:q.x,y:q.y,d:Math.random()*9,r:R*(.4+Math.random()*.8)});}}
function frame(t){
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W,H);
  var z=(.5+.2*seg(t,0,40)-.13*seg(t,46,66)+.03*Math.sin(t*.6))*Math.min(1,Math.min(W,H)/520);
  g.translate(W*.14,H*.86);g.scale(z,z);g.rotate(t*.012+Math.sin(t*.15)*.05);
  if(t<52){stroke(build(t),.85,z);if(parts&&t<1){parts=null;}}
  else{
    if(!parts)makeParts();
    var e=t-52;stroke(frozen,Math.max(0,.85*(1-e/4)),z);
    g.fillStyle='#bfeeff';g.shadowColor='rgba(127,216,255,.9)';g.shadowBlur=8/z;
    for(var i=0;i<parts.length;i++){var o=parts[i],u=e-o.d;if(u<0){if(e<4)continue;continue;}
      if(u>o.life)continue;var f=u/o.life,k=1-Math.pow(1-f,3);
      g.globalAlpha=(1-f)*.9;g.beginPath();g.arc(o.x+o.vx*k*2,o.y+o.vy*k*2+f*f*R*.8,o.s/z,0,P2);g.fill();}
    g.globalAlpha=1;g.lineWidth=1/z;
    for(i=0;i<pops.length;i++){var pp=pops[i],w=e-pp.d;if(w<0||w>1.6)continue;g.strokeStyle='rgba(127,216,255,'+(.8*(1-w/1.6))+')';g.beginPath();g.arc(pp.x,pp.y,pp.r*(w/1.6),0,P2);g.stroke();}
    // gone before the loop restarts
  }
  g.globalAlpha=1;
}
if(reduce){frame(40);return;}
var t0=performance.now(),last=0;
function tick(now){requestAnimationFrame(tick);if(document.hidden||now-last<33)return;last=now;
  var t=(((now-t0)/1000)*spd)%LOOP;frame(t);}
requestAnimationFrame(tick);
})();

/* ================= Gateway geometry: the splash-screen construction =================
   A small, growing library of generators (the Codex's own grammar: point, circle, vesica,
   spiral, connected lattice — "integrate proportions" §12) rendered as luminescent blue
   fibers of light. One is picked at random, in a randomly chosen corner (golden-ratio
   point, 38.2%/61.8%), on every visit, so the entrance is never quite the same twice but
   is always built from the same honest few primitives. Library starts small and is meant
   to keep growing — add a function to MOTIFS, nothing else needs to change. */
(function(){
var introEl=document.getElementById('intro');
if(!introEl) return;
var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
var PI=Math.PI,P2=PI*2,PHI=1.618033988749895;
var cv=document.createElement('canvas');cv.id='geoIntro';
var g=cv.getContext('2d'),W,H;
function size(){var r=introEl.getBoundingClientRect();W=cv.width=Math.max(1,r.width);H=cv.height=Math.max(1,r.height);}
var overlay=document.getElementById('introOverlay');
introEl.insertBefore(cv, overlay||introEl.firstChild);
size();addEventListener('resize',size);

/* -- small shape helpers, all in local unit space, roughly -1..1 -- */
function circlePts(cx,cy,r,n){n=n||72;var o=[];for(var i=0;i<=n;i++){var a=i/n*P2;o.push([cx+r*Math.cos(a),cy+r*Math.sin(a)]);}return o;}
function arcPts(cx,cy,r,a0,a1,n){n=n||40;var o=[];for(var i=0;i<=n;i++){var a=a0+(a1-a0)*i/n;o.push([cx+r*Math.cos(a),cy+r*Math.sin(a)]);}return o;}
function linePts(ax,ay,bx,by,n){n=n||2;var o=[];for(var i=0;i<=n;i++){var u=i/n;o.push([ax+(bx-ax)*u,ay+(by-ay)*u]);}return o;}
function spiralPts(cx,cy,r0,r1,a0,dir,turns,n){n=n||90;var o=[];for(var i=0;i<=n;i++){var u=i/n,r=r0+(r1-r0)*u,a=a0+dir*u*turns*P2;o.push([cx+r*Math.cos(a),cy+r*Math.sin(a)]);}return o;}
function ringCenters(n,r,offset){var o=[];for(var i=0;i<n;i++){var a=i/n*P2+(offset||0);o.push([r*Math.cos(a),r*Math.sin(a)]);}return o;}
function grp(pts){return {pts:pts};}

/* -- the motif library: each returns {groups:[...]} in local unit space -- */
var MOTIFS={
  seedOfLife:function(rnd){var n=6,r=.42,cen=[[0,0]].concat(ringCenters(n,r,rnd()*P2));
    return cen.map(function(c){return grp(circlePts(c[0],c[1],r));});},
  flowerOfLife:function(rnd){var n=6,r=.3,a0=rnd()*P2,cen=[[0,0]].concat(ringCenters(n,r,a0));
    var ring2=ringCenters(n,r*Math.sqrt(3),a0+PI/n).concat(ringCenters(n,r*2,a0));
    return cen.concat(ring2).map(function(c){return grp(circlePts(c[0],c[1],r));});},
  metatronLite:function(rnd){var n=6,r=.36,a0=rnd()*P2,cen=[[0,0]].concat(ringCenters(n,r,a0)),out=[];
    cen.forEach(function(c){out.push(grp(circlePts(c[0],c[1],r*.9)));});
    for(var i=0;i<cen.length;i++)for(var j=i+1;j<cen.length;j++)out.push(grp(linePts(cen[i][0],cen[i][1],cen[j][0],cen[j][1])));
    return out;},
  vesicaPiscis:function(rnd){var r=.46,d=r,a=rnd()*P2;
    return [grp(circlePts(-d/2*Math.cos(a),-d/2*Math.sin(a),r)),grp(circlePts(d/2*Math.cos(a),d/2*Math.sin(a),r))];},
  sriYantraLite:function(rnd){var a0=rnd()*P2,out=[],k;
    for(k=0;k<3;k++){var s=.86-k*.17,rot=a0+k*.12;out.push(grp(triPts(0,0,s,rot,1)));out.push(grp(triPts(0,0,s*.82,rot+PI,-1)));}
    return out;
    function triPts(cx,cy,s,rot,dir){var o=[];for(var i=0;i<=3;i++){var a=rot+dir*i/3*P2;o.push([cx+s*Math.cos(a),cy+s*Math.sin(a)]);}return o;}},
  goldenSpiral:function(rnd){var dir=rnd()<.5?1:-1,a0=rnd()*P2;
    return [grp(spiralPts(0,0,.03,.95,a0,dir,2.1,140))];},
  vinylRecord:function(rnd){var a0=rnd()*P2,out=[],rs=[.95,.78,.6,.42,.25];
    rs.forEach(function(r){out.push(grp(circlePts(0,0,r)));});
    out.push(grp(circlePts(0,0,.06)));
    out.push(grp(spiralPts(.95*Math.cos(a0),.95*Math.sin(a0),.95,.08,a0+PI,rnd()<.5?1:-1,.3,30)));
    return out;},
  cassetteTape:function(rnd){var dx=.42,r=.3,a0=rnd()*P2,out=[];
    [-1,1].forEach(function(s){out.push(grp(circlePts(s*dx,0,r)));
      out.push(grp(spiralPts(s*dx,0,.03,r*.85,a0,s>0?1:-1,3.2,70)));});
    out.push(grp(linePts(-dx,-r*.95,dx,-r*.95)));out.push(grp(linePts(-dx,r*.95,dx,r*.95)));
    return out;},
  speakerCone:function(rnd){var a0=rnd()*P2,out=[],rs=[.9,.68,.46,.24],k;
    rs.forEach(function(r){out.push(grp(circlePts(0,0,r)));});
    var rays=10;for(k=0;k<rays;k++){var a=a0+k/rays*P2;out.push(grp(linePts(.92*Math.cos(a),.92*Math.sin(a),1.08*Math.cos(a),1.08*Math.sin(a))));}
    return out;},
  snailShell:function(rnd){var dir=rnd()<.5?1:-1,a0=rnd()*P2;
    return [grp(spiralPts(0,0,.02,.92,a0,dir,3.4,160))];},
  atomOrbit:function(rnd){var a0=rnd()*P2,out=[grp(circlePts(0,0,.07))],tilts=[0,PI/3,-PI/3],k;
    tilts.forEach(function(tl,i){var pts=circlePts(0,0,.75).map(function(p){var y=p[1]*.36;return [p[0]*Math.cos(tl)-y*Math.sin(tl),p[0]*Math.sin(tl)+y*Math.cos(tl)];});
      out.push(grp(pts));var a=a0+i*2;out.push(grp(circlePts(.75*Math.cos(a)*Math.cos(tl),.75*Math.cos(a)*Math.sin(tl)+.75*.36*Math.sin(a)*Math.cos(tl)*0+ .27*Math.sin(a),.05)));});
    return out;},
  crystalFacet:function(rnd){var a0=rnd()*P2,out=[],rs=[.9,.5],k;
    rs.forEach(function(r){out.push(grp(circlePts(0,0,r,6)));});
    for(k=0;k<6;k++){var a=a0+k/6*P2;out.push(grp(linePts(.5*Math.cos(a0+k/6*P2),.5*Math.sin(a0+k/6*P2),.9*Math.cos(a),.9*Math.sin(a))));}
    return out;},
  rotaryEngine:function(rnd){var a0=rnd()*P2,out=[grp(circlePts(0,0,.92))],k;
    var tri=[];for(k=0;k<3;k++){var a=a0+k/3*P2;tri.push([.55*Math.cos(a),.55*Math.sin(a)]);}
    for(k=0;k<3;k++){var A=tri[k],B=tri[(k+1)%3],mx=(A[0]+B[0])/2,my=(A[1]+B[1])/2,
      ang0=Math.atan2(A[1]-my,A[0]-mx),ang1=Math.atan2(B[1]-my,B[0]-mx);
      out.push(grp(arcPts(mx,my,.95,ang0,ang1<ang0?ang1+P2:ang1,30)));}
    return out;},
  boxerEngine:function(rnd){var a0=rnd()*P2,out=[grp(circlePts(-.4,0,.4)),grp(circlePts(.4,0,.4))],k;
    for(k=0;k<2;k++){var cx=k?.4:-.4;out.push(grp(linePts(cx-.4,0,cx+.4,0)));}
    return out;},
  cloudPuff:function(rnd){var seed=rnd(),out=[],n=5+Math.floor(rnd()*3),k;
    for(k=0;k<n;k++){var x=-.8+k*(1.6/(n-1)),y=.15*Math.sin(k*1.7+seed*9),r=.22+.12*Math.sin(k*2.3+seed*5);
      out.push(grp(circlePts(x,y,Math.abs(r)+.14)));}
    return out;},
  leafVesica:function(rnd){var a0=rnd()*P2,r=.95;
    return [grp(circlePts(0,-r*.5,r)),grp(circlePts(0,r*.5,r)),grp(linePts(0,-.85,0,.85))];},
  honeycombLattice:function(rnd){var a0=rnd()*P2,r=.26,out=[],cen=[[0,0]].concat(ringCenters(6,r*Math.sqrt(3),a0+PI/6));
    cen.forEach(function(c){out.push(grp(circlePts(c[0],c[1],r,6)));});
    return out;},
  starPolygon:function(rnd){var pts=[2,3][Math.floor(rnd()*2)]===2?5:7,skip=2,a0=rnd()*P2,out=[],start=0;
    var seq=[];for(var i=0;i<pts;i++)seq.push((i*skip)%pts);
    var poly=[];seq.forEach(function(idx){var a=a0+idx/pts*P2;poly.push([.9*Math.cos(a),.9*Math.sin(a)]);});
    poly.push(poly[0]);out.push(grp(poly));out.push(grp(circlePts(0,0,.9)));
    return out;}
};
var NAMES=Object.keys(MOTIFS);

/* The Codex's own seven-level chakra/colour/tone axis (§8 of Book II) and its Four
   Dimensions of Integrated Development, used here as real parameters rather than as
   seventy-one hand-drawn variants: one theme, genuinely re-coloured and re-animated
   by the same two tables every time, is the Codex's own "integrate proportions" method. */
/* All seven stay in the site's own luminescent blue family (matching the blue accent
   elsewhere on the page) rather than the traditional rainbow — Red's call. The chakras
   are still told apart, just through light and weight (deep/dim at the root, brightest
   and most delicate at the crown) instead of hue. */
var CHAKRAS=[
  {name:'Root',    rgb:[60,140,200]},
  {name:'Sacral',  rgb:[75,165,220]},
  {name:'Solar',   rgb:[90,185,235]},
  {name:'Heart',   rgb:[105,200,245]},
  {name:'Throat',  rgb:[127,216,255]},
  {name:'ThirdEye',rgb:[160,225,255]},
  {name:'Crown',   rgb:[200,238,255]}
];
var DIMENSIONS={
  physical: {rotMul:.55, pulseMul:.6,  glowMul:.8,  widthMul:1.25, alphaMul:1.0},
  emotional:{rotMul:.85, pulseMul:1.8, glowMul:1.1, widthMul:.95,  alphaMul:1.0},
  mental:   {rotMul:1.5, pulseMul:.5,  glowMul:.75, widthMul:.8,   alphaMul:.95},
  spiritual:{rotMul:.35, pulseMul:1.1, glowMul:1.6, widthMul:1.0,  alphaMul:1.15}
};
var DIM_NAMES=Object.keys(DIMENSIONS);

/* mulberry32: tiny deterministic PRNG so one visit's whole construction (shape, colour,
   corner and motion) comes from a single random seed, picked fresh per page load. */
function mulberry32(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;var t=Math.imul(seed^seed>>>15,1|seed);
  t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};}
var seed=(Date.now()^Math.floor(Math.random()*0xffffffff))>>>0;
var rnd=mulberry32(seed);
var motifName=NAMES[Math.floor(rnd()*NAMES.length)];
var groups=MOTIFS[motifName](rnd);
var chakra=CHAKRAS[Math.floor(rnd()*CHAKRAS.length)];
var dim=DIMENSIONS[DIM_NAMES[Math.floor(rnd()*DIM_NAMES.length)]];
var rgb=chakra.rgb;
/* corner anchor at the Codex's own golden point (38.2% / 61.8% in from the chosen edges) */
var cornerX=rnd()<.5?.382:.618, cornerY=rnd()<.5?.382:.618;
var scalePortion=.46+rnd()*.14; /* big: 46%-60% of the shorter side */
var rotDir=rnd()<.5?1:-1, rotSpeed=(.006+rnd()*.01)*dim.rotMul;
/* Two slow, slightly-detuned waves layered together instead of one clean sine: the motion
   never repeats on a simple cycle, stays small enough that it reads as still while you're
   looking at it, and only shows itself once you look away and back — no obvious "breathing". */
var pA1=(.008+rnd()*.012)*dim.pulseMul, pF1=.045+rnd()*.05, pP1=rnd()*P2;
var pA2=(.004+rnd()*.007)*dim.pulseMul, pF2=.11+rnd()*.09,  pP2=rnd()*P2;
var rot0=rnd()*P2;
var start=performance.now(),raf=null;

function draw(t){
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W,H);
  var R=Math.min(W,H)*scalePortion;
  g.save();
  g.translate(W*cornerX,H*cornerY);
  var pulse=1+pA1*Math.sin(t*pF1+pP1)+pA2*Math.sin(t*pF2+pP2);
  g.rotate(rot0+rotDir*rotSpeed*t);g.scale(R*pulse,R*pulse);
  var a1=(.5*dim.alphaMul).toFixed(3),a2=(.95*dim.alphaMul).toFixed(3);
  g.lineWidth=(1.1*dim.widthMul)/(R*pulse);
  g.strokeStyle='rgba('+rgb[0]+','+rgb[1]+','+rgb[2]+','+a1+')';
  g.shadowColor='rgba('+rgb[0]+','+rgb[1]+','+rgb[2]+','+a2+')';
  g.shadowBlur=(14*dim.glowMul)/(R*pulse);
  for(var i=0;i<groups.length;i++){
    var delay=i*.14,reveal=ease((t-delay)/1.6);
    if(reveal<=0)continue;
    var pts=groups[i].pts,n=Math.max(2,Math.round(pts.length*Math.min(1,reveal)));
    g.beginPath();g.moveTo(pts[0][0],pts[0][1]);
    for(var j=1;j<n;j++)g.lineTo(pts[j][0],pts[j][1]);
    g.stroke();
  }
  g.restore();
}
function ease(x){x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);}
if(reduce){draw(groups.length*.14+1.6);return;}
function tick(now){
  if(getComputedStyle(introEl).display==='none'){raf=null;return;}
  var t=(now-start)/1000;draw(t);raf=requestAnimationFrame(tick);
}
raf=requestAnimationFrame(tick);
})();
