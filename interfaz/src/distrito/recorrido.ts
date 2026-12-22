// El recorrido guiado: del rajo al barco, parada por parada. Cada una dice adónde va la cámara (un equipo o una vista), qué
// se está mirando y con qué cifra del día se mide.
import { pegar } from '../lib/formato'
import type { Vista } from './escena'

export interface ParadaRecorrido {
  id: string
  titulo: string
  texto: string
  sector?: string
  equipo?: string
  /** La vista, si no es un equipo: el punto va en píxeles de la foto (10 m cada uno). */
  vista?: Omit<Vista, 'x' | 'z'> & { en: [number, number] }
}

const PARADAS: ParadaRecorrido[] = [
  {
    id: 'inicio',
    titulo: 'Escondida, en medio del desierto',
    texto: 'A 3.100 metros de altura y a 170 km de Antofagasta está la mina de cobre que más produce en el mundo. Vamos a seguir el mineral desde el rajo hasta el barco que se lo lleva.',
    vista: { en: [675, 1270], distancia: 25_500, azimut: 64, altura: 43, dura: 2200 },
  },
  {
    id: 'rajo',
    titulo: 'El rajo',
    texto: 'Más de 500 metros de hondo. Cada escalón se llama banco: sostiene las paredes y le da a las palas un piso donde trabajar.',
    sector: 'rajo-escondida',
    vista: { en: [1046, 881], distancia: 4500, azimut: 118, altura: 36 },
  },
  { id: 'perforar', titulo: 'Perforar y tronar', texto: 'La perforadora deja una malla de pozos que se llenan con explosivo. La tronadura rompe el banco en trozos que la pala puede cargar.', sector: 'rajo-escondida', equipo: 'PE-02' },
  { id: 'cargar', titulo: 'Cargar', texto: 'Cada baldada de la pala lleva unas 100 toneladas: con tres o cuatro llena un camión, en un par de minutos.', sector: 'rajo-escondida', equipo: 'PA-04' },
  { id: 'chancar', titulo: 'Chancar', texto: 'Los camiones vacían aquí. El cono del chancador aprieta la roca contra la pared hasta dejarla en trozos de menos de 20 cm.', sector: 'chancado', equipo: 'CH-01' },
  { id: 'correas', titulo: 'Las correas', texto: 'El mineral sigue solo, por kilómetros de correa, hasta el acopio de cada planta.', sector: 'chancado', equipo: 'CV-02' },
  { id: 'moler', titulo: 'Moler', texto: 'El molino SAG gira con agua, bolas de acero y el mismo mineral. Un solo molino usa tanta electricidad como una ciudad chica.', sector: 'laguna-seca', equipo: 'MS-02' },
  { id: 'clasificar', titulo: 'Clasificar', texto: 'En los ciclones la pulpa gira: lo fino sale por arriba y sigue; lo grueso vuelve al molino de bolas.', sector: 'laguna-seca', equipo: 'CI-02' },
  { id: 'flotar', titulo: 'Flotar', texto: 'El sulfuro de cobre se pega a las burbujas y sube con la espuma. Lo que queda abajo es relave.', sector: 'laguna-seca', equipo: 'FL-02' },
  { id: 'espesar', titulo: 'Recuperar el agua', texto: 'En los espesadores el sólido se hunde y el agua clara rebalsa por el borde. En el desierto, cada litro que vuelve cuenta.', sector: 'laguna-seca', equipo: 'ES-02' },
  { id: 'relaves', titulo: 'El tranque de relaves', texto: 'Lo que no tiene cobre se guarda aquí para siempre. Una barcaza toma el agua de la laguna y la manda de vuelta a la planta.', sector: 'relaves', equipo: 'BA-01' },
  { id: 'lixiviar', titulo: 'El otro camino: lixiviar', texto: 'Los óxidos no flotan. Se apilan y se riegan con ácido durante meses, hasta que el cobre se disuelve.', sector: 'lixiviacion', equipo: 'AP-01' },
  { id: 'catodos', titulo: 'Cobre puro', texto: 'La corriente saca el cobre de la solución y lo deja en placas de 99,99 % de pureza, listas para vender.', sector: 'sxew', equipo: 'EW-01' },
  {
    id: 'puerto',
    titulo: '170 km más abajo: Puerto Coloso',
    texto: 'El concentrado baja solo por un ducto, desde 3.100 metros de altura hasta el mar. Aquí termina el viaje por tierra.',
    sector: 'puerto-coloso',
    vista: { en: [634, 648], distancia: 1050, azimut: 186, altura: 17, dura: 2600 },
  },
  { id: 'filtrar', titulo: 'Filtrar', texto: 'El filtro exprime el concentrado entre placas con tela. Sale casi seco: seguro para el barco y sin hacer polvo.', sector: 'puerto-coloso', equipo: 'FI-01' },
  { id: 'desalar', titulo: 'El agua hace el camino de vuelta', texto: 'En el mismo puerto se le quita la sal al agua de mar. Después sube los 170 km hasta la mina, para no sacar agua del desierto.', sector: 'puerto-coloso', equipo: 'DS-01' },
  { id: 'embarcar', titulo: 'Embarcar', texto: 'El cargador baja su tubo hasta adentro de la bodega del barco y la va llenando. De aquí el cobre parte al mundo.', sector: 'puerto-coloso', equipo: 'CB-01' },
]

export const RECORRIDO = PARADAS.map((p) => ({ ...p, titulo: pegar(p.titulo), texto: pegar(p.texto) }))
