// Las luces de la noche: un brillo en cada punto y, de lejos, al menos un punto encendido en la pantalla.
import * as THREE from 'three'
import type { Montaje } from './montaje'

function texturaLuz() {
  if (typeof document === 'undefined') return null
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, 'rgba(255,240,205,1)')
  grad.addColorStop(0.2, 'rgba(255,205,125,0.7)')
  grad.addColorStop(1, 'rgba(255,170,80,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}

/** Dos luces por equipo, a los lados y arriba. */
export function enPuntos(montaje: Montaje) {
  const p = new THREE.Vector3()
  return [...montaje.equipos.values()].flatMap((e) => [-0.4, 0.4].flatMap((s) => p.set(e.tamano.x * s, Math.min(16, e.tamano.y * 0.8), e.tamano.z * 0.4).applyMatrix4(e.matriz).toArray()))
}

export function conLuces(puntos: number[]) {
  const brillo = new THREE.PointsMaterial({ map: texturaLuz(), size: 74, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(puntos, 3))
  const nodo = new THREE.Group()
  nodo.name = 'luces'
  nodo.visible = false
  nodo.add(new THREE.Points(geo, brillo), new THREE.Points(geo, new THREE.PointsMaterial({ color: '#ffd9a0', size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.8, depthWrite: false })))
  return { nodo, brillo, encender: (si: boolean) => void (nodo.visible = si) }
}
