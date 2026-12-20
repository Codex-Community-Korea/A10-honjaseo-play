// Procedural skin shared by both renderers. Do not advance the scene RNG.
export function paintHull(a) {
 let seed=102;
 const random=()=> (seed=seed*16807%2147483647)/2147483647;
 const W=2048,H=1280;
 a.canvas.width=W;
 a.canvas.height=H;
 a.fillStyle='#93989a';a.fillRect(0,0,W,H);
 const X=x=>(16+x)*64,Y=t=>H*(.5+t/(2*Math.PI));
 const columns=[-16,-11.2,-3.4,7.25,10,11.63,15.9];
 for(let i=1;i<columns.length;i++)for(let j=0;j<8;j++){
   const x=X(columns[i-1]),y=(j-1)*160+95,w=X(columns[i])-x;
   a.fillStyle='rgba(27,32,38,'+random()*.057+')';a.fillRect(x,y,w,160);
   a.fillStyle='#26292b88';a.fillRect(x,y,w,.97);a.fillRect(x,y,1.35,160);
   a.fillStyle='#d8dde181';a.fillRect(x,y+1,w,.68);a.fillRect(x+1.4,y,.8,160);
 }
 for(const x of [-11.2,-3.4,7.24,10,14.8]){
  for(const s of [-1,1]){
   const l=X(x),r=l+s*(x===-3.4?9:44),grad=a.createLinearGradient(l,0,r,0);
   grad.addColorStop(0,'#11172266');grad.addColorStop(.3,'#11172212');grad.addColorStop(1,'#11172200');
   a.fillStyle=grad;a.fillRect(l,0,r-l,H);
  }
 }
 for(const y of [Y(.28),Y(.28)-640]){
   a.save();a.translate(X(-1.19),y);a.scale(1,-1);
   a.fillStyle='#353d41';a.font='bold 70px Arial';a.fillText('02',0,31);
   a.fillStyle='#41474a';a.fillRect(-104,-21,87,3);a.fillRect(-104,-14,87,1);
   a.font='bold 12px Arial';a.fillText('L U N A R',-103,9);
   a.restore();
 }
 for(let i=0;i<95;i++){
  const x=random()*W,y=random()*H;
  a.fillStyle=random()<.5?'#fff1':'#13161918';a.fillRect(x,y,2+random()*7,1.2);
 }
 for(let i=0;i<10500;i++){
  a.fillStyle=random()<.5?'#f8f6e809':'#1c23260b';a.fillRect(random()*W,random()*H,4+random()**3*69,.54+random()*1.7);
 }
 const pixels=a.getImageData(0,0,W,H),p=pixels.data;
 for(let i=0;i<p.length;i+=4){
   const t=(random()+random()+random()-1.5)*13;
   p[i]+=t;p[i+1]+=t;p[i+2]+=t;
 }
 a.putImageData(pixels,0,0);
}
