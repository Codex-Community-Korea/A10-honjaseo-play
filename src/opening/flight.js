// The only flight asset is E's shared ship. Camera-space metres, image plane 1280 × 720.
import * as T from 'three'
export {thrustAt} from './mix/mix.js'
import { rayLighting } from './flight-rays.js'
import { lighting } from './flight-light.js'
import { highlights, lensResponse } from './flight-optics.js'
import { createShip, flightSolar, solarLayouts, solarSpan, shipSpec } from '../ship/ship.js'

// Fixed deck incidence and initial roll. For the D2 tracking pass at 24.2 s,
// H = normalize(sun + eye) in the unadjusted local basis. Rotate about the
// hull by atan2(-H.y, H.z), then about the panel shaft by asin(H.x).
const deckPitch = .45145515209552145, startRoll = -2.397375025195559
const panels = flightSolar.panels
const layout = solarLayouts[panels]
export const spec = Object.freeze({ model: '03', panels, wingspan: solarSpan(panels),
  cells: 2 * layout.sections * layout.stations.length, engines: shipSpec.nozzles.length,
  deckPitch, startRoll })

// A conservative hull and a tight box around the tilted solar wings.
// Guard each corner against all four perspective planes without enlarging
// the invisible empty volume at the nose or exhaust to the full wingspan.
const corners = []
function box(x0, x1, ry, rz) {
  for (const x of [x0, x1]) for (const y of [-ry, ry]) for (const z of [-rz, rz]) {
    corners.push(new T.Vector3(x,y,z).applyAxisAngle(new T.Vector3(1,0,0), startRoll))
  }
}
box(-16,16,3.45,3.45)
for (const x of layout.stations) box(x-2.1, x+2.1, spec.wingspan/2+.09, 1.25)
export function frameLimit(centre, axis, normal, binormal, f) {
  for (const {x,y,z} of corners) {
    const depth = -centre[2]-axis[2]*x-normal[2]*y-binormal[2]*z
    for (let i=0; i<2; ++i) {
      const s = Math.abs(centre[i]+axis[i]*x+normal[i]*y+binormal[i]*z)
      f = Math.min(f,(i===0 ? 624 : 344)*depth/Math.max(.001,s))
    }
  }
  return f
}

export function makeFlight(ctx) {
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(30,16/9,1,100000)
  const ship = createShip({panelPitch:deckPitch})
  const solar = ship.getObjectByName('solar')
  if (solar?.userData.layout !== panels || !ship.getObjectByName('solar-cells')) throw Error('Solar array missing')
  const renderer = new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
  renderer.setSize(1280,720,false)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = .84
  const sun = new T.DirectionalLight(0xfff9ed,3.45)
  sun.castShadow = true
  Object.assign(sun.shadow.camera,{left:-17,right:17,top:17,bottom:-17,near:12,far:60})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(1536,1536)
  sun.shadow.normalBias = .013
  sun.shadow.bias = -.00009
  const bounce = new T.DirectionalLight(0x9bc7ff,.21)
  const sky=new T.HemisphereLight(0xd8e9ff,0x7994b3,.22)
  scene.add(ship,sun,bounce,sky)
  const setLighting=lighting(scene,ship,sun,bounce,sky)
  const x=new T.Vector3(), y=x.clone(), z=x.clone(), basis=new T.Matrix4()
  const phase = new T.Matrix4().makeRotationX(startRoll)
  const earth = new T.Vector3(0,0,-1)
  const panAxis = new T.Vector3(-Math.sin(22*Math.PI/180),Math.cos(22*Math.PI/180),0)
  let samples=1, reflections=[], rays
  let previous = ''
  return (v,look=0) => {
    const key = [ctx.canvas.width,v.drive,v.exhaustTime,v.activeNozzles,look,v.f,...v.centre,...v.basis,...v.sun].join(',')
    if (previous !== key) {
      const scale=(look>=3 ? 2 : 1)*ctx.canvas.width/1280
      if(scale!==samples){
        samples=scale
        renderer.setSize(1280*scale,720*scale,false)
      }
      camera.position.fromArray(v.centre).negate()
      camera.fov = 2*Math.atan(360/v.f)*180/Math.PI
      camera.updateProjectionMatrix()
      basis.makeBasis(x.fromArray(v.basis),y.fromArray(v.basis,3),z.fromArray(v.basis,6))
      ship.setRotationFromMatrix(basis.multiply(phase))
      sun.position.fromArray(v.sun).setLength(36)
      bounce.position.copy(earth).applyAxisAngle(panAxis,v.pan).setLength(36)
      renderer.toneMappingExposure=look>=5 ? .98 : .84
      rays?.(false)
      setLighting(look===8 ? 7 : look,v)
      if(look===8){
        ship.updateMatrixWorld(true)
        rays ??= rayLighting(ship,sun)
        rays(true)
      }
      renderer.render(scene,camera)
      reflections=look>=5 ? highlights(ship.matrixWorld,camera.position,sun.position.clone().normalize(),v.f) : []
      previous = key
    }
    ctx.save()
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(renderer.domElement,0,0,1280,720)
    lensResponse(ctx,reflections,look===6)
    ctx.restore()
  }
}
