// El terreno de la escena: el encuadre (el relieve con la foto satelital encima), los rajos con su malla fina, el
// desierto de alrededor y el cielo. De lejos manda la foto. De cerca, donde un píxel de la foto ya ocupa varios de la
// pantalla, aparece un grano de suelo y, en las paredes de los rajos, la forma de los bancos.
import * as THREE from 'three'
import { ALTO_BANCO, CARA, type RajoTallado } from './rajos'
import type { Entorno, Relieve } from './relieve'

export interface TexturasTerreno {
  color: THREE.Texture
  normales: THREE.Texture
  entorno: THREE.Texture
  entornoNormales: THREE.Texture
}

/** Un ruido que se repite sin costura, con su relieve: el rojo es el tono; el verde y el azul, hacia dónde se inclina. */
function texturaGrano(lado = 256) {
  let semilla = 20261218
  const azar = () => {
    semilla = (Math.imul(semilla, 1664525) + 1013904223) >>> 0
    return semilla / 4294967296
  }
  const h = new Float32Array(lado * lado)
  for (const [celdas, fuerza] of [
    [6, 0.5],
    [13, 0.55],
    [29, 0.5],
    [61, 0.42],
    [127, 0.3],
  ] as const) {
    const red = Float32Array.from({ length: celdas * celdas }, azar)
    for (let j = 0; j < lado; j++)
      for (let i = 0; i < lado; i++) {
        const x = (i / lado) * celdas
        const y = (j / lado) * celdas
        const x0 = Math.floor(x)
        const y0 = Math.floor(y)
        const u = (x - x0) ** 2 * (3 - 2 * (x - x0))
        const v = (y - y0) ** 2 * (3 - 2 * (y - y0))
        const en = (a: number, b: number) => red[(b % celdas) * celdas + (a % celdas)]
        const arriba = en(x0, y0) * (1 - u) + en(x0 + 1, y0) * u
        const abajo = en(x0, y0 + 1) * (1 - u) + en(x0 + 1, y0 + 1) * u
        h[j * lado + i] += (arriba * (1 - v) + abajo * v - 0.5) * fuerza
      }
  }
  const datos = new Uint8Array(lado * lado * 4)
  const a8 = (v: number) => THREE.MathUtils.clamp(Math.round((v * 0.5 + 0.5) * 255), 0, 255)
  for (let j = 0; j < lado; j++)
    for (let i = 0; i < lado; i++) {
      const k = j * lado + i
      const este = h[j * lado + ((i + 1) % lado)] - h[k]
      const sur = h[((j + 1) % lado) * lado + i] - h[k]
      datos.set([a8(h[k] * 1.5), a8(-este * 7), a8(-sur * 7), 255], k * 4)
    }
  const t = new THREE.DataTexture(datos, lado, lado, THREE.RGBAFormat)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}

/**
 * El material del suelo. `mpp` son los metros de terreno que tapa un píxel de la pantalla: con él, el grano y los bancos
 * entran de a poco al acercarse, justo cuando la foto (10 m por píxel) empieza a quedar corta.
 */
function materialSuelo(color: THREE.Texture, normales: THREE.Texture, grano: THREE.Texture, conBancos: boolean) {
  const m = new THREE.MeshStandardMaterial({
    map: color,
    normalMap: normales,
    normalMapType: THREE.ObjectSpaceNormalMap,
    roughness: 0.97,
    metalness: 0,
  })
  m.onBeforeCompile = (s) => {
    s.uniforms.grano = { value: grano }
    const varying = `varying vec3 vMundo;${conBancos ? '\nvarying vec2 vBanco;\nvarying vec3 vForma;' : ''}`
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${varying}${conBancos ? '\nattribute vec2 banco;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvMundo = position;${conBancos ? '\nvBanco = banco;\nvForma = normal;' : ''}`)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform sampler2D grano;\n${varying}`)
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float mpp = max(length(dFdx(vMundo)), length(dFdy(vMundo)));
        float cerca = 1.0 - smoothstep(2.5, 13.0, mpp);
        vec3 g1 = texture2D(grano, vMundo.xz / 230.0).xyz * 2.0 - 1.0;
        vec3 g2 = texture2D(grano, vMundo.zx / 53.0 + 0.37).xyz * 2.0 - 1.0;
        diffuseColor.rgb *= 1.0 + cerca * (0.1 * g1.x + 0.085 * g2.x);
        ${
          conBancos
            ? `// los bancos, píxel a píxel: g va de 0 (al pie de una berma) a 1; la cara es el último tramo
        float detalle = (1.0 - smoothstep(1.6, 5.0, mpp)) * vBanco.x;
        float fBanco = (vBanco.y + 1.6 * g2.x) / ${ALTO_BANCO.toFixed(1)};
        float anchoF = clamp(fwidth(vBanco.y / ${ALTO_BANCO.toFixed(1)}), 1e-4, 1.0);
        float g = fract(fBanco);
        float suaveF = max(anchoF, 0.03);
        float cara = smoothstep(${(1 - CARA).toFixed(3)} - suaveF, ${(1 - CARA).toFixed(3)} + suaveF, g) * (1.0 - smoothstep(1.0 - suaveF, 1.0, g));
        detalle *= 1.0 - smoothstep(0.22, 0.6, anchoF);
        {
          float pie = 1.0 - smoothstep(0.0, 0.05 + anchoF, abs(g - ${(1 - CARA).toFixed(3)}));
          float cresta = 1.0 - smoothstep(0.0, 0.04 + anchoF, min(g, 1.0 - g));
          diffuseColor.rgb *= 1.0 + detalle * (0.1 * cresta - 0.22 * pie - 0.1 * cara + 0.16 * cara * g1.x);
        }`
            : ''
        }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        ${
          conBancos
            ? `{
          // la berma mira hacia arriba; la cara, hacia donde cae la pared
          vec3 lisa = normalize(vForma);
          vec2 cae = lisa.xz / max(length(lisa.xz), 1e-3);
          vec3 berma = normalize(mix(lisa, vec3(0.0, 1.0, 0.0), 0.8));
          vec3 enCara = normalize(vec3(cae.x * 0.9, 0.42, cae.y * 0.9));
          normal = normalize(mix(normal, normalMatrix * mix(berma, enCara, cara), detalle));
        }`
            : ''
        }
        normal = normalize(normal + normalMatrix * vec3(g1.y * 0.1 + g2.y * 0.13, 0.0, g1.z * 0.1 + g2.z * 0.13) * cerca);`,
      )
  }
  m.customProgramCacheKey = () => (conBancos ? 'suelo-rajo' : 'suelo')
  return m
}

/** Una malla sobre una grilla de columnas y filas, con las celdas que `falta` diga que no van. */
function mallaDeGrilla(
  nx: number,
  nz: number,
  punto: (i: number, j: number) => [x: number, y: number, z: number],
  uvDe: (x: number, z: number) => [number, number],
  falta: (i: number, j: number) => boolean = () => false,
) {
  const pos = new Float32Array(nx * nz * 3)
  const uv = new Float32Array(nx * nz * 2)
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i
      const p = punto(i, j)
      pos.set(p, k * 3)
      uv.set(uvDe(p[0], p[2]), k * 2)
    }
  const indices = new Uint32Array((nx - 1) * (nz - 1) * 6)
  let q = 0
  for (let j = 0; j < nz - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      if (falta(i, j)) continue
      const a = j * nx + i
      const c = a + nx
      indices.set([a, c, a + 1, a + 1, c, c + 1], q)
      q += 6
    }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  geo.setIndex(new THREE.BufferAttribute(indices.slice(0, q), 1))
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  return geo
}

function sombras(m: THREE.Mesh, proyecta = true) {
  m.castShadow = proyecta
  m.receiveShadow = true
  return m
}

export function construirTerreno(r: Relieve, t: TexturasTerreno, rajos: RajoTallado[], anisotropia: number) {
  const grupo = new THREE.Group()
  grupo.name = 'terreno'
  for (const x of [t.color, t.entorno]) x.colorSpace = THREE.SRGBColorSpace
  for (const x of [t.normales, t.entornoNormales]) x.colorSpace = THREE.NoColorSpace
  for (const x of Object.values(t) as THREE.Texture[]) x.anisotropy = anisotropia
  const grano = texturaGrano()
  const alto = (cota: number) => (cota - r.cotaMin) * r.exageracion
  const uvBloque = (x: number, z: number): [number, number] => [x / r.ladoX + 0.5, 0.5 - z / r.ladoZ]

  // el encuadre; donde hay un rajo queda un hueco que llena su malla fina
  const huecos = rajos.map((x) => x.talla)
  const bloque = mallaDeGrilla(
    r.nx,
    r.nz,
    (i, j) => [(i / (r.nx - 1) - 0.5) * r.ladoX, alto(r.alturas[j * r.nx + i]), (j / (r.nz - 1) - 0.5) * r.ladoZ],
    uvBloque,
    (i, j) => huecos.some((h) => i >= h.i0 && i < h.i1 && j >= h.j0 && j < h.j1),
  )
  grupo.add(sombras(new THREE.Mesh(bloque, materialSuelo(t.color, t.normales, grano, false))))

  if (rajos.length) {
    const material = materialSuelo(t.color, t.normales, grano, true)
    for (const rajo of rajos) {
      const { nx, nz, x0, z0, dx, dz, alturas } = rajo.talla
      const geo = mallaDeGrilla(nx, nz, (i, j) => [x0 + i * dx, alto(alturas[j * nx + i]), z0 + j * dz], uvBloque)
      geo.setAttribute('banco', new THREE.BufferAttribute(rajo.banco, 2))
      grupo.add(sombras(new THREE.Mesh(geo, material)))
    }
  }

  if (r.entorno) grupo.add(mallaEntorno(r.entorno, t, alto))
  grupo.add(corteEste(r, alto))
  return grupo
}

/** El desierto alrededor del encuadre, con un hueco donde va el encuadre y un faldón que tapa la juntura. */
function mallaEntorno(e: Entorno, t: TexturasTerreno, alto: (cota: number) => number) {
  const { xs, zs } = e
  const nx = xs.length
  const nz = zs.length
  const ancho = xs[nx - 1] - xs[0]
  const largo = zs[nz - 1] - zs[0]
  const [f0, f1] = e.filas
  const y = (i: number, j: number) => alto(e.alturas[j * nx + i])
  const uvDe = (x: number, z: number): [number, number] => [(x - xs[0]) / ancho, 1 - (z - zs[0]) / largo]
  const material = new THREE.MeshStandardMaterial({
    map: t.entorno,
    normalMap: t.entornoNormales,
    normalMapType: THREE.ObjectSpaceNormalMap,
    roughness: 0.97,
    metalness: 0,
    side: THREE.DoubleSide,
  })
  const grupo = new THREE.Group()
  const suelo = mallaDeGrilla(nx, nz, (i, j) => [xs[i], y(i, j), zs[j]], uvDe, (i, j) => i >= e.columna && j >= f0 && j < f1)
  grupo.add(sombras(new THREE.Mesh(suelo, material), false))

  // el faldón: del borde del hueco hacia abajo
  const borde: [number, number][] = []
  for (let i = nx - 1; i >= e.columna; i--) borde.push([i, f0])
  for (let j = f0 + 1; j <= f1; j++) borde.push([e.columna, j])
  for (let i = e.columna + 1; i < nx; i++) borde.push([i, f1])
  const faldon = mallaDeGrilla(
    borde.length,
    2,
    (k, abajo) => [xs[borde[k][0]], y(...borde[k]) - abajo * 160, zs[borde[k][1]]],
    uvDe,
  )
  grupo.add(sombras(new THREE.Mesh(faldon, material), false))
  return grupo
}

/** El costado este, donde termina el archivo del relieve: el corte del terreno, con los estratos de la roca. */
function corteEste(r: Relieve, alto: (cota: number) => number) {
  const puntos: [z: number, y: number][] = []
  const e = r.entorno
  const x = r.ladoX / 2
  if (e) for (let j = 0; j < e.filas[0]; j++) puntos.push([e.zs[j], alto(e.alturas[(j + 1) * e.xs.length - 1])])
  for (let j = 0; j < r.nz; j++) puntos.push([(j / (r.nz - 1) - 0.5) * r.ladoZ, alto(r.alturas[(j + 1) * r.nx - 1])])
  if (e) for (let j = e.filas[1] + 1; j < e.zs.length; j++) puntos.push([e.zs[j], alto(e.alturas[(j + 1) * e.xs.length - 1])])
  const fondo = Math.min(...puntos.map((p) => p[1])) - 900
  const geo = mallaDeGrilla(
    puntos.length,
    2,
    (k, abajo) => [x, abajo ? fondo : puntos[k][1], puntos[k][0]],
    (_, z) => [z / 9000, 0],
  )
  const pos = geo.getAttribute('position')
  const uv = geo.getAttribute('uv')
  for (let k = 0; k < pos.count; k++) uv.setY(k, (pos.getY(k) - fondo) / 2600)
  const lienzo = document.createElement('canvas')
  lienzo.width = 8
  lienzo.height = 256
  const g = lienzo.getContext('2d')!
  const capas = ['#8a6a4e', '#7b5b43', '#94735a', '#6d5040', '#85674f', '#75574a', '#9a7a5e', '#6a4d3e']
  let y = 0
  for (let k = 0; y < 256; k++) {
    const grosor = 9 + ((k * 37) % 23)
    g.fillStyle = capas[k % capas.length]
    g.fillRect(0, y, 8, grosor)
    y += grosor
  }
  const mapa = new THREE.CanvasTexture(lienzo)
  mapa.colorSpace = THREE.SRGBColorSpace
  mapa.wrapS = mapa.wrapT = THREE.RepeatWrapping
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: mapa, roughness: 1, side: THREE.DoubleSide }))
}

/** El cielo: una cúpula con el color del horizonte (el mismo de la bruma) abajo y el del cenit arriba. */
export function construirCielo(radio: number) {
  const material = new THREE.ShaderMaterial({
    uniforms: { horizonte: { value: new THREE.Vector3() }, cenit: { value: new THREE.Vector3() } },
    vertexShader: `varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    // los colores van tal cual a la pantalla, igual que la bruma: así el horizonte no se nota
    fragmentShader: `uniform vec3 horizonte;
      uniform vec3 cenit;
      varying vec3 vDir;
      void main() {
        float h = max(normalize(vDir).y, 0.0);
        gl_FragColor = vec4(mix(horizonte, cenit, pow(smoothstep(0.0, 0.75, h), 0.6)), 1.0);
      }`,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  })
  const m = new THREE.Mesh(new THREE.SphereGeometry(radio, 32, 20), material)
  m.renderOrder = -1
  m.frustumCulled = false
  const enPantalla = (hex: string) => {
    const c = new THREE.Color(hex).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace)
    return new THREE.Vector3(c.r, c.g, c.b)
  }
  return {
    malla: m,
    poner(horizonte: string, cenit: string) {
      material.uniforms.horizonte.value = enPantalla(horizonte)
      material.uniforms.cenit.value = enPantalla(cenit)
    },
  }
}
