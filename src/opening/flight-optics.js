import { Vector3 } from 'three'

// Narrow polished facets of two real circumferential seams. Angles are
// measured from +Z to +Y in the E model. Normals are fixed to the hull,
// not the lens. Each row is x, radius, azimuth, bevel, width (deg), gain.
const rad = Math.PI / 180
const facets = [
  [15.055, 1.58, -47.73, 37.25, .94, 1],
  [14.85,  1.77, -45.67, 34.70, .54, .41],
  [-3.35,  3.26,  -6.67, 28.49, .62, .91],
  [ 7.22,  3.26,  -4.25, 21.77, .34, .45]
].map(([x,r,az,tilt,width,gain])=>{
  const y=Math.sin(rad*az), z=Math.cos(rad*az), k=Math.cos(rad*tilt)
  return {
    point:new Vector3(x,r*y,r*z),
    normal:new Vector3(Math.sin(rad*tilt),k*y,k*z),
    variance:(width*rad)**2, gain
  }
})

// Neither the intensity nor the pixel location is keyed to playback time.
// The narrow glint is superimposed on the broad BRDF of the surrounding metal.
export function highlights(rotation,eye,sun,focal) {
  const hits=[]
  for (const {point,normal,variance,gain} of facets) {
    const pos=point.clone().applyMatrix4(rotation).sub(eye)
    if(pos.z>=-1)continue
    const n=normal.clone().transformDirection(rotation)
    if(n.dot(sun)<=0 || n.dot(pos)>=0)continue
    const h=pos.clone().normalize().negate().add(sun).normalize()
    const error=h.distanceToSquared(n)/variance
    const power=gain/((1+.42*error)**2)
    if(power<.003)continue
    hits.push({x:640-focal*pos.x/pos.z,y:360+focal*pos.y/pos.z,power})
  }
  return hits
}

// Only reflections above the coating threshold can produce a streak.
// The two smaller glints stay on the metal. The second, dimmer main
// reflection has a shorter streak and a much weaker optical ghost.
export function opticalGain(power) {
  const u=Math.max(0,(power-.46)/.54)
  return u*u*(3-2*u)*power
}

// A lens response at the projected reflection, before titles/subtitles.
// Small, near-white core and a low-energy shoulder on both lenses. Only G
// has the thin horizontal scatter and weaker off-axis internal reflections.
export function lensResponse(ctx,hits,anamorphic) {
  if(!hits.length)return
  ctx.save()
  const alpha=ctx.globalAlpha
  ctx.globalCompositeOperation='lighter'
  function spot(x,y,rx,ry,rgb,strength,profile) {
    if(strength<.002)return
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(rx,ry)
    ctx.globalAlpha=alpha*Math.min(1,strength)
    const g=ctx.createRadialGradient(0,0,0,0,0,1)
    for(const [at,a] of profile)g.addColorStop(at,'rgba('+rgb+','+a+')')
    ctx.fillStyle=g
    ctx.fillRect(-1,-1,2,2)
    ctx.restore()
  }
  const halo=[[0,1],[.09,.72],[.23,.36],[.41,.13],[.67,.033],[1,0]]
  const streak=[[0,1],[.055,.73],[.24,.34],[.53,.14],[.82,.035],[1,0]]
  const ghost=[[0,.28],[.52,.36],[.68,.42],[.86,.53],[.92,.3],[1,0]]
  const fringe=[[0,.025],[.62,.08],[.79,.22],[.88,.76],[.95,.15],[1,0]]
  for (const {x,y,power:p} of hits) {
    const s=.42+.58*Math.sqrt(p)
    spot(x,y,86*s,94*s,'255,231,197',p*.31,halo)
    spot(x,y,27*s,31*s,'255,247,228',p*.84,halo)
    spot(x,y,7*s,9*s,'255,254,247',p*1.75,halo)
    const gain=opticalGain(p)
    if(!anamorphic||gain<.002)continue
    // Three partially overlapping bands form one interrupted, fine
    // streak. Dispersion and falloff differ on the inner and outer sides.
    const dx=640-x,dy=360-y, side=Math.sign(dx)
    const spread=(.53+.47*p)*Math.pow(p,2.45)
    const span=425*spread
    spot(x+side*span*.086,y+.3,span,1.85,'108,175,243',gain*.77,streak)
    spot(x-side*span*.21,y-.95,span*.61,2.32,'151,175,226',gain*.36,streak)
    spot(x+side*span*.36,y+1.55,span*.24,1.44,'92,177,196',gain*.31,halo)
    spot(x,y,234*spread,9.8,'99,156,229',gain*.47,halo)
    spot(x,y,91*s,3.2,'252,245,222',gain*.87,streak)
    spot(x,y,112*s,151*s,'182,205,237',gain*.235,halo)
    // One soft, slightly decentered iris reflection on the optical axis.
    // The faint coloured edge decays first as the reflection leaves the lens.
    const edge=gain*gain
    const gx=640+dx*.91, gy=360+dy*.91
    spot(gx,gy,28,42,'134,206,212',edge*.125,ghost)
    spot(gx-.024*dx,gy-.024*dy,28,42,'88,141,206',edge*.085,fringe)
    spot(gx+.033*dx,gy+.033*dy,25,39,'209,132,86',edge*.046,fringe)
    spot(640+dx*1.87,360+dy*1.87,88,113,'186,114,60',edge*.075,halo)
  }
  ctx.restore()
}
