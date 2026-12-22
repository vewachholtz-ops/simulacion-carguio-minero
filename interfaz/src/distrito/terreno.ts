// El terreno de la escena: el encuadre (el relieve con la foto satelital encima), los rajos con su malla fina, el
// desierto de alrededor y el cielo. De lejos manda la foto. De cerca, donde un píxel de la foto ya ocupa varios de la
// pantalla, el suelo toma un grano más fino y las paredes de los rajos pasan a ser bancos de verdad, con textura de roca.
import * as THREE from 'three'
import { ALTO_BANCO, BERMA, cortarEnBancos, type RajoTallado } from './rajos'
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

/** Una pared de roca que se repite sin costura: el rojo es el tono; el verde y el azul, la inclinación; el alfa, las grietas. */
function texturaRoca(lado = 512) {
  let semilla = 7411
  const azar = () => {
    semilla = (Math.imul(semilla, 1664525) + 1013904223) >>> 0
    return semilla / 4294967296
  }
  const alto = new Float32Array(lado * lado).fill(0)
  const tono = new Float32Array(lado * lado).fill(0)
  const grieta = new Float32Array(lado * lado).fill(1)
  // bloques más altos que anchos, en dos tamaños: la distancia a los dos centros más cercanos da la grieta entre ellos
  for (const [cx, cy, fuerza] of [
    [11, 6, 1],
    [29, 19, 0.5],
  ] as const) {
    const px = Float32Array.from({ length: cx * cy }, azar)
    const py = Float32Array.from({ length: cx * cy }, azar)
    const nivel = Float32Array.from({ length: cx * cy }, azar)
    for (let j = 0; j < lado; j++)
      for (let i = 0; i < lado; i++) {
        const x = (i / lado) * cx
        const y = (j / lado) * cy
        const [x0, y0] = [Math.floor(x), Math.floor(y)]
        let d1 = 9
        let d2 = 9
        let cual = 0
        for (let v = -1; v <= 1; v++)
          for (let u = -1; u <= 1; u++) {
            const k = ((y0 + v + cy) % cy) * cx + ((x0 + u + cx) % cx)
            const d = Math.hypot(x0 + u + px[k] - x, y0 + v + py[k] - y)
            if (d < d1) {
              d2 = d1
              d1 = d
              cual = k
            } else if (d < d2) d2 = d
          }
        const k = j * lado + i
        const g = Math.min(1, (d2 - d1) / 0.13)
        alto[k] += fuerza * (nivel[cual] * 0.7 + g * 0.22)
        tono[k] += fuerza * (nivel[cual] - 0.5) * 0.62
        grieta[k] *= 1 - (1 - g) * 0.62 * (0.4 + 0.6 * fuerza)
      }
  }
  // y el grano de la piedra
  for (const [celdas, fuerza] of [
    [9, 0.4],
    [31, 0.28],
    [97, 0.2],
  ] as const) {
    const red = Float32Array.from({ length: celdas * celdas }, azar)
    for (let j = 0; j < lado; j++)
      for (let i = 0; i < lado; i++) {
        const [x, y] = [(i / lado) * celdas, (j / lado) * celdas]
        const [x0, y0] = [Math.floor(x), Math.floor(y)]
        const [u, v] = [x - x0, y - y0]
        const en = (a: number, b: number) => red[(b % celdas) * celdas + (a % celdas)]
        const n = (en(x0, y0) * (1 - u) + en(x0 + 1, y0) * u) * (1 - v) + (en(x0, y0 + 1) * (1 - u) + en(x0 + 1, y0 + 1) * u) * v - 0.5
        alto[j * lado + i] += n * fuerza * 0.5
        tono[j * lado + i] += n * fuerza
      }
  }
  const datos = new Uint8Array(lado * lado * 4)
  const a8 = (v: number) => THREE.MathUtils.clamp(Math.round((v * 0.5 + 0.5) * 255), 0, 255)
  for (let j = 0; j < lado; j++)
    for (let i = 0; i < lado; i++) {
      const k = j * lado + i
      const este = alto[j * lado + ((i + 1) % lado)] - alto[j * lado + ((i + lado - 1) % lado)]
      const norte = alto[((j + 1) % lado) * lado + i] - alto[((j + lado - 1) % lado) * lado + i]
      datos.set([a8(tono[k]), a8(-este * 1.8), a8(-norte * 1.8), Math.round(grieta[k] * 255)], k * 4)
    }
  const t = new THREE.DataTexture(datos, lado, lado, THREE.RGBAFormat)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 8
  t.needsUpdate = true
  return t
}

/** Un hoyo rectangular en el suelo (la excavación de un chancador): se ve lo que haya puesto adentro. */
export interface Hoyo {
  x: number
  z: number
  mx: number
  mz: number
  /** Giro alrededor de la vertical, en radianes. */
  giro: number
}
const MAX_HOYOS = 6

/** Lo que comparten los materiales del suelo y que la escena cambia al vuelo. */
export class Suelo {
  readonly uniformes = {
    grano: { value: texturaGrano() },
    roca: { value: texturaRoca() },
    /** 0: las paredes lisas, con la foto; 1: cortadas en bancos. */
    corte: { value: 0 },
    /** El mar: los segundos que lleva moviéndose y el color del cielo que refleja. */
    tiempo: { value: 0 },
    cieloMar: { value: new THREE.Color('#c9d6df') },
    hoyos: { value: Array.from({ length: MAX_HOYOS }, () => new THREE.Vector4(0, 0, -1, -1)) },
    ejes: { value: Array.from({ length: MAX_HOYOS }, () => new THREE.Vector2(1, 0)) },
  }

  abrir(hoyos: Hoyo[]) {
    this.uniformes.hoyos.value.forEach((v, i) => {
      const h = hoyos[i]
      if (h) v.set(h.x, h.z, h.mx, h.mz)
      else v.set(0, 0, -1, -1)
      this.uniformes.ejes.value[i].set(Math.cos(h?.giro ?? 0), Math.sin(h?.giro ?? 0))
    })
  }

  liberar() {
    this.uniformes.grano.value.dispose()
    this.uniformes.roca.value.dispose()
  }
}

const DECLARA_HOYOS = `uniform vec4 hoyos[${MAX_HOYOS}];
uniform vec2 ejes[${MAX_HOYOS}];`
const ABRE_HOYOS = `for (int i = 0; i < ${MAX_HOYOS}; i++) {
  vec2 q = vMundo.xz - hoyos[i].xy;
  q = vec2(q.x * ejes[i].x - q.y * ejes[i].y, q.x * ejes[i].y + q.y * ejes[i].x);
  if (abs(q.x) < hoyos[i].z && abs(q.y) < hoyos[i].w) discard;
}`

/** Para que un hoyo también deje pasar la luz: la sombra del suelo, con los mismos hoyos. */
function materialSombra(suelo: Suelo) {
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, suelo.uniformes)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo = position;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMundo;\n${DECLARA_HOYOS}`).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${ABRE_HOYOS}`)
  }
  m.customProgramCacheKey = () => 'sombra-suelo'
  return m
}

/**
 * El material del suelo. `mpp` son los metros de terreno que tapa un píxel de la pantalla: con él, el grano entra de a poco
 * al acercarse, justo cuando la foto (10 m por píxel) empieza a quedar corta. Con `r`, además, sabe pintar las paredes
 * cortadas en bancos: la berma con su ripio, la cara de roca, los escombros al pie.
 */
function materialSuelo(color: THREE.Texture, normales: THREE.Texture, suelo: Suelo, r?: Relieve, side: THREE.Side = THREE.FrontSide, conMar = false) {
  const m = new THREE.MeshStandardMaterial({ map: color, normalMap: normales, normalMapType: THREE.ObjectSpaceNormalMap, roughness: 0.97, metalness: 0, side })
  const bancos = !!r
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, suelo.uniformes)
    const varying = `varying vec3 vMundo;${bancos ? '\nvarying vec3 vBanco;' : ''}`
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${varying}${bancos ? '\nattribute vec3 banco;\nuniform float corte;' : ''}`)
    if (r)
      // la altura va del terreno liso a los escalones; la foto se ubica por x y z
      s.vertexShader = s.vertexShader
        .replace('#include <uv_vertex>', `vMapUv = vec2(position.x / ${r.ladoX.toFixed(1)} + 0.5, 0.5 - position.z / ${r.ladoZ.toFixed(1)});\nvNormalMapUv = vMapUv;`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
        .replace('#include <begin_vertex>', `vec3 transformed = vec3(position.x, mix(banco.x * ${r.exageracion.toFixed(3)}, position.y, corte), position.z);\nvMundo = transformed;\nvBanco = banco;`)
    else s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo = position;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform sampler2D grano;\nuniform sampler2D roca;\nuniform float corte;\n${varying}\n${DECLARA_HOYOS}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${ABRE_HOYOS}`)
      .replace(
        '#include <map_fragment>',
        `float mpp = max(length(dFdx(vMundo)), length(dFdy(vMundo)));
        float cerca = 1.0 - smoothstep(2.5, 13.0, mpp);
        float alLado = 1.0 - smoothstep(0.25, 1.4, mpp);
        float alPie = 1.0 - smoothstep(0.05, 0.3, mpp);
        vec3 g1 = texture2D(grano, vMundo.xz / 230.0).xyz * 2.0 - 1.0;
        vec3 g2 = texture2D(grano, vMundo.zx / 53.0 + 0.37).xyz * 2.0 - 1.0;
        vec3 g3 = texture2D(grano, vMundo.xz / 11.0 + 0.11).xyz * 2.0 - 1.0;
        // la foto se lee con un temblor de pocos metros: de cerca, los bordes borrosos se vuelven irregulares
        vec2 tiembla = (g2.yz * 5.0 + g3.yz * 1.8) * cerca * vec2(${(1 / 18100).toExponential(4)}, ${(1 / 28000).toExponential(4)});
        vec4 foto = texture2D(map, vMapUv + tiembla);
        // al lado de un equipo, un píxel de la foto es una mancha de diez metros: queda su color, y el detalle lo pone el grano
        vec3 g4 = texture2D(grano, vMundo.zx / 3.1 + 0.53).xyz * 2.0 - 1.0;
        foto.rgb = mix(foto.rgb, textureLod(map, vMapUv, 2.2).rgb, alLado * 0.75);
        ${
          bancos
            ? `// en el fondo del rajo la foto trae su propia sombra; de cerca se aclara, que la sombra la pone la escena
        float claridad = dot(textureLod(map, vMapUv, 3.6).rgb, vec3(0.3, 0.55, 0.15));
        float aclara = mix(1.0, clamp(0.33 / max(claridad, 0.02), 1.0, 2.7), cerca * 0.85);
        foto.rgb *= aclara;`
            : 'float aclara = 1.0;'
        }
        foto.rgb *= 1.0 + cerca * (0.1 * g1.x + 0.085 * g2.x) + alLado * 0.17 * g3.x + alPie * 0.2 * g4.x;
        // por dónde cae el terreno, y los surcos que deja lo que rueda cerro abajo: finos a lo ancho, largos hacia abajo
        vec3 lisa = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0;
        vec2 cae = lisa.xz / max(length(lisa.xz), 1e-3);
        float haciaX = smoothstep(0.3, 0.7, cae.x * cae.x);
        float ladera = smoothstep(0.26, 0.56, length(lisa.xz)) * cerca${bancos ? ' * (1.0 - vBanco.z)' : ''};
        vec3 surco = mix(texture2D(grano, vec2(vMundo.x / 83.0, vMundo.y / 640.0)).xyz, texture2D(grano, vec2(vMundo.z / 83.0, vMundo.y / 640.0 + 0.4)).xyz, haciaX) * 2.0 - 1.0;
        vec3 surquito = mix(texture2D(grano, vec2(vMundo.x / 21.0, vMundo.y / 190.0)).xyz, texture2D(grano, vec2(vMundo.z / 21.0, vMundo.y / 190.0 + 0.4)).xyz, haciaX) * 2.0 - 1.0;
        foto.rgb *= 1.0 + ladera * (0.2 * surco.x + 0.13 * surquito.x);
        ${
          bancos
            ? `float pared = vBanco.y * corte;
        float fBanco = vBanco.x / ${ALTO_BANCO.toFixed(1)} + ${((r!.cotaMin / ALTO_BANCO) % 1).toFixed(5)};
        float g = fract(fBanco);
        float ancho = clamp(fwidth(fBanco), 1e-4, 1.0);
        float suave = max(ancho * 0.7, 0.012);
        // la cara es el último tramo de cada banco; de muy lejos, el promedio
        float cara = smoothstep(${BERMA.toFixed(3)} - suave, ${BERMA.toFixed(3)} + suave, g) * (1.0 - smoothstep(1.0 - suave, 1.0, g));
        cara = mix(cara, ${(1 - BERMA).toFixed(3)}, smoothstep(0.5, 1.0, ancho));
        vec4 rA = texture2D(roca, vMundo.zy / 41.0);
        vec4 rB = texture2D(roca, vMundo.xy / 41.0 + 0.37);
        vec4 piedra = mix(rB, rA, haciaX);
        vec4 fina = mix(texture2D(roca, vMundo.xy / 12.0), texture2D(roca, vMundo.zy / 12.0), haciaX);
        vec3 ripio = texture2D(roca, vMundo.xz / 17.0).rgb;
        // el color de la zona, sin las rayas ni las sombras de la foto
        vec2 dx = vec2(0.0026, 0.0);
        vec2 dy = vec2(0.0, 0.0017);
        vec3 zona = textureLod(map, vMapUv, 3.0).rgb * 0.32 + 0.17 * (textureLod(map, vMapUv + dx, 3.2).rgb + textureLod(map, vMapUv - dx, 3.2).rgb + textureLod(map, vMapUv + dy, 3.2).rgb + textureLod(map, vMapUv - dy, 3.2).rgb);
        if (vBanco.z > 0.002) {
          // el piso del rajo: tierra apisonada, con las pasadas de los camiones en dos direcciones
          vec2 pasada = mix(vec2(dot(vMundo.xz, vec2(0.83, 0.56)), dot(vMundo.xz, vec2(-0.56, 0.83))), vec2(dot(vMundo.xz, vec2(0.35, -0.94)), dot(vMundo.xz, vec2(0.94, 0.35))), step(0.0, g1.y));
          float huella = texture2D(grano, pasada / vec2(31.0, 560.0)).x * 2.0 - 1.0;
          vec3 piso = zona * aclara * (1.1 + 0.12 * g1.x + 0.1 * g2.x + 0.13 * huella + alLado * 0.15 * g3.x + alPie * 0.2 * g4.x);
          foto.rgb = mix(foto.rgb, piso, vBanco.z * cerca * 0.8);
        }
        if (pared > 0.002) {
          float veta = texture2D(grano, vMundo.xz / 610.0 + vMundo.y / 900.0).x * 2.0 - 1.0;
          zona *= (1.0 + 0.1 * g1.x) * aclara;
          vec3 enCara = zona * (0.8 + 0.62 * (piedra.r - 0.5) + alLado * 0.5 * (fina.r - 0.5)) * mix(0.5, 1.0, piedra.a) * mix(1.0, mix(0.66, 1.0, fina.a), alLado);
          enCara = mix(enCara, enCara * vec3(1.2, 0.95, 0.78), smoothstep(0.05, 0.42, veta));
          enCara = mix(enCara, enCara * vec3(0.9, 0.98, 1.04), smoothstep(0.05, 0.42, -veta));
          float escombro = smoothstep(${(BERMA - 0.24).toFixed(3)}, ${BERMA.toFixed(3)}, g + 0.05 * g2.x);
          vec3 enBerma = zona * (1.16 + 0.13 * g2.x + alLado * 0.12 * g3.x);
          enBerma = mix(enBerma, zona * (0.82 + 0.6 * (ripio.r - 0.5)), escombro * 0.85);
          float pie = exp(-abs(g - ${BERMA.toFixed(3)}) / 0.085);
          float cresta = 1.0 - smoothstep(0.0, 0.035 + ancho, min(g, 1.0 - g));
          vec3 cortada = mix(enBerma, enCara, cara) * (1.0 - 0.34 * pie + 0.12 * cresta);
          foto.rgb = mix(foto.rgb, cortada, pared);
        }`
            : ''
        }
        ${
          conMar
            ? `float mar = 1.0 - smoothstep(0.2, 1.3, vMundo.y);
        vec3 ola = vec3(0.0);
        if (mar > 0.0) {
          // tres marejadas que se cruzan; de lejos quedan solo las más largas
          vec3 o1 = texture2D(grano, (vMundo.xz + tiempo * vec2(5.0, 7.0)) / 460.0).xyz * 2.0 - 1.0;
          vec3 o2 = texture2D(grano, (vMundo.zx + tiempo * vec2(-3.6, 2.8)) / 131.0).xyz * 2.0 - 1.0;
          vec3 o3 = texture2D(grano, (vMundo.xz + tiempo * vec2(1.5, -2.1)) / 27.0).xyz * 2.0 - 1.0;
          float media = 1.0 - smoothstep(3.0, 16.0, mpp);
          float corta = 1.0 - smoothstep(0.5, 3.0, mpp);
          ola = vec3(o1.y * 0.34 + o2.y * 0.42 * media + o3.y * 0.24 * corta, 0.0, o1.z * 0.34 + o2.z * 0.42 * media + o3.z * 0.24 * corta);
          // la foto dice dónde rompen las olas y dónde el fondo es claro; mar adentro, el azul hondo
          float claro = dot(foto.rgb, vec3(0.3, 0.55, 0.15));
          vec3 hondo = vec3(0.010, 0.050, 0.075) * (1.0 + 0.25 * o1.x + 0.2 * o2.x * media);
          vec3 bajo = vec3(0.022, 0.150, 0.165);
          vec3 agua = mix(hondo, bajo, smoothstep(0.03, 0.12, claro) * smoothstep(0.98, 1.35, foto.g / max(foto.r, 0.001)));
          float rompe = smoothstep(0.16, 0.42, claro * (1.0 + 0.55 * o2.x * media + 0.5 * o3.x * corta + 0.35 * sin(tiempo * 0.5 + vMundo.x * 0.021 + vMundo.z * 0.017)));
          foto.rgb = mix(foto.rgb, mix(agua, vec3(0.78, 0.84, 0.85), rompe), mar);
          ola *= 1.0 - rompe * 0.7;
        }`
            : ''
        }
        diffuseColor *= foto;`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        vec3 rugoso = vec3(g1.y * 0.1 + g2.y * 0.13, 0.0, g1.z * 0.1 + g2.z * 0.13) * cerca + vec3(g3.y, 0.0, g3.z) * 0.2 * alLado + vec3(g4.y, 0.0, g4.z) * 0.24 * alPie;
        float ladeo = (surco.y * 0.3 + surquito.y * 0.2) * ladera;
        rugoso += vec3(ladeo * (1.0 - haciaX), 0.0, ladeo * haciaX);
        ${
          bancos
            ? `if (pared > 0.002) {
          vec3 enPlano = normalize(vec3(lisa.x * 0.1, 1.0, lisa.z * 0.1) + rugoso * 1.3);
          vec2 q = mix(rB.gb, rA.gb, haciaX) * 2.0 - 1.0 + alLado * 0.7 * (fina.gb * 2.0 - 1.0);
          vec3 enPared = normalize(vec3(cae.x * 0.93, 0.34, cae.y * 0.93) + 0.62 * vec3(q.x * (1.0 - haciaX), q.y, q.x * haciaX));
          normal = normalize(mix(normal, normalMatrix * mix(enPlano, enPared, cara), pared));
          rugoso *= 1.0 - pared;
        }`
            : ''
        }
        ${conMar ? 'rugoso = mix(rugoso, ola, mar);\n        normal = normalize(mix(normal, normalMatrix * vec3(0.0, 1.0, 0.0), mar));' : ''}
        normal = normalize(normal + normalMatrix * rugoso);`,
      )
    if (conMar)
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float tiempo;\nuniform vec3 cieloMar;')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.32, mar);')
        // el cielo en el agua: casi nada mirando hacia abajo, mucho hacia el horizonte
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float rasante = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 4.0);
        totalEmissiveRadiance += mar * cieloMar * (0.018 + 0.42 * rasante);`)
  }
  m.customProgramCacheKey = () => (bancos ? 'suelo-rajo' : conMar ? 'suelo-mar' : 'suelo')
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

function sombras(m: THREE.Mesh, proyecta = true, recibe = true) {
  m.castShadow = proyecta
  m.receiveShadow = recibe
  return m
}

export interface Terreno {
  grupo: THREE.Group
  suelo: Suelo
  /** Arma de a poco los bancos de los rajos; devuelve si ya están. */
  avanzar: () => boolean
}

export function construirTerreno(r: Relieve, t: TexturasTerreno, rajos: RajoTallado[], anisotropia: number, conMar = false): Terreno {
  const grupo = new THREE.Group()
  grupo.name = 'terreno'
  for (const x of [t.color, t.entorno]) x.colorSpace = THREE.SRGBColorSpace
  for (const x of [t.normales, t.entornoNormales]) x.colorSpace = THREE.NoColorSpace
  for (const x of Object.values(t) as THREE.Texture[]) x.anisotropy = anisotropia
  const suelo = new Suelo()
  const sombra = materialSombra(suelo)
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
  const liso = materialSuelo(t.color, t.normales, suelo, undefined, THREE.FrontSide, conMar)
  const piso = sombras(new THREE.Mesh(bloque, liso))
  piso.customDepthMaterial = sombra
  grupo.add(piso)

  // cada rajo parte liso, con la foto; sus bancos se cortan después, sin trabar la carga
  const enBancos = rajos.length ? materialSuelo(t.color, t.normales, suelo, r) : null
  const lisas = rajos.map((rajo) => {
    const { nx, nz, x0, z0, dx, dz, alturas } = rajo.talla
    const m = sombras(new THREE.Mesh(mallaDeGrilla(nx, nz, (i, j) => [x0 + i * dx, alto(alturas[j * nx + i]), z0 + j * dz], uvBloque), liso))
    m.customDepthMaterial = sombra
    grupo.add(m)
    return m
  })
  const cola = rajos.flatMap((rajo, i) => (rajo.conBancos ? [{ i, paso: cortarEnBancos(rajo, r.cotaMin, r.exageracion) }] : []))
  const avanzar = () => {
    const actual = cola[0]
    if (!actual) return true
    const q = actual.paso.next()
    if (!q.done) return false
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(q.value.posicion, 3))
    geo.setAttribute('banco', new THREE.BufferAttribute(q.value.banco, 3))
    geo.computeBoundingSphere()
    const m = sombras(new THREE.Mesh(geo, enBancos!))
    m.customDepthMaterial = sombra
    grupo.add(m)
    grupo.remove(lisas[actual.i])
    lisas[actual.i].geometry.dispose()
    cola.shift()
    return !cola.length
  }

  // el borde del encuadre, hacia abajo: tapa la juntura con el terreno de alrededor, que es más grueso
  const orilla: [number, number][] = []
  for (let i = 0; i < r.nx; i++) orilla.push([i, 0])
  for (let j = 1; j < r.nz; j++) orilla.push([r.nx - 1, j])
  for (let i = r.nx - 2; i >= 0; i--) orilla.push([i, r.nz - 1])
  for (let j = r.nz - 2; j >= 0; j--) orilla.push([0, j])
  const dobleCara = materialSuelo(t.color, t.normales, suelo, undefined, THREE.DoubleSide, conMar)
  grupo.add(
    sombras(
      new THREE.Mesh(
        faldon(
          orilla.map(([i, j]) => [(i / (r.nx - 1) - 0.5) * r.ladoX, alto(r.alturas[j * r.nx + i]), (j / (r.nz - 1) - 0.5) * r.ladoZ]),
          uvBloque,
        ),
        dobleCara,
      ),
      false,
      false,
    ),
  )
  if (r.entorno) grupo.add(mallaEntorno(r.entorno, t, suelo, alto, conMar))
  return { grupo, suelo, avanzar }
}

/** Una pollera que cuelga de un borde: tapa las rendijas entre dos mallas de distinto detalle. */
function faldon(borde: [x: number, y: number, z: number][], uvDe: (x: number, z: number) => [number, number], largo = 160) {
  return mallaDeGrilla(borde.length, 2, (k, abajo) => [borde[k][0], borde[k][1] - abajo * largo, borde[k][2]], uvDe)
}

/** El desierto alrededor del encuadre, con un hueco donde va el encuadre y un faldón que tapa la juntura. */
function mallaEntorno(e: Entorno, t: TexturasTerreno, suelo: Suelo, alto: (cota: number) => number, conMar: boolean) {
  const { xs, zs } = e
  const nx = xs.length
  const nz = zs.length
  const ancho = xs[nx - 1] - xs[0]
  const largo = zs[nz - 1] - zs[0]
  const [f0, f1] = e.filas
  const [c0, c1] = e.columnas
  const y = (i: number, j: number) => alto(e.alturas[j * nx + i])
  const uvDe = (x: number, z: number): [number, number] => [(x - xs[0]) / ancho, 1 - (z - zs[0]) / largo]
  const material = materialSuelo(t.entorno, t.entornoNormales, suelo, undefined, THREE.DoubleSide, conMar)
  const grupo = new THREE.Group()
  const malla = mallaDeGrilla(nx, nz, (i, j) => [xs[i], y(i, j), zs[j]], uvDe, (i, j) => i >= c0 && i < c1 && j >= f0 && j < f1)
  grupo.add(sombras(new THREE.Mesh(malla, material), false))

  // el faldón: del borde del hueco hacia abajo
  const borde: [number, number][] = []
  for (let i = c1; i >= c0; i--) borde.push([i, f0])
  for (let j = f0 + 1; j <= f1; j++) borde.push([c0, j])
  for (let i = c0 + 1; i <= c1; i++) borde.push([i, f1])
  for (let j = f1 - 1; j >= f0; j--) borde.push([c1, j])
  const cuelga = faldon(
    borde.map(([i, j]) => [xs[i], y(i, j), zs[j]]),
    uvDe,
  )
  grupo.add(sombras(new THREE.Mesh(cuelga, material), false, false))
  return grupo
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
