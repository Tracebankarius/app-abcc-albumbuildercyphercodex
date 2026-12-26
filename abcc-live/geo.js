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
