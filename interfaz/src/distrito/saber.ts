// Qué hace cada tipo de equipo, en palabras simples, y las medidas típicas de uno así. Son valores generales de la minería
// del cobre, para dar una idea del tamaño; no son los de los equipos de la compañía.
export interface Saber {
  hace: string
  /** Nombre y valor de cada medida típica. */
  ficha: [string, string][]
}

export const SABER: Record<string, Saber> = {
  CA: { hace: 'Lleva el mineral de la pala al chancador, y el lastre al botadero. Sube cargado y baja vacío, todo el día.', ficha: [['Carga por viaje', '300 a 360 t'], ['Alto de la rueda', '4 m']] },
  PA: { hace: 'Saca la roca ya tronada y carga los camiones. Trabaja con electricidad, por un cable que la sigue en el suelo.', ficha: [['Carga por balde', '80 a 110 t'], ['Baldadas por camión', '3 a 4']] },
  CF: { hace: 'Carga camiones donde no conviene llevar una pala: acopios, limpieza y frentes chicos.', ficha: [['Carga por balde', '30 a 40 t'], ['Alto de la rueda', '4 m']] },
  PE: { hace: 'Perfora los pozos donde va el explosivo. Con la tronadura, el banco queda en trozos que la pala puede cargar.', ficha: [['Diámetro del pozo', '27 a 31 cm'], ['Largo del pozo', '16 a 17 m']] },
  BU: { hace: 'Empuja y empareja: arma el borde del botadero y limpia el piso donde trabajan las palas.', ficha: [['Peso', '100 t'], ['Ancho de la hoja', '6 m']] },
  MO: { hace: 'Mantiene parejos los caminos. Un camino malo gasta neumáticos y hace más lentos a los camiones.', ficha: [['Ancho de la hoja', '7 m']] },
  CH: { hace: 'Recibe el mineral de los camiones y lo rompe hasta dejarlo en trozos de menos de 20 cm.', ficha: [['Capacidad', '6 a 9 mil t/h'], ['Entra', 'hasta 1,3 m'], ['Sale', 'menos de 20 cm']] },
  CV: { hace: 'Lleva el mineral chancado sin usar camiones, kilómetros y kilómetros, hasta el acopio de la planta.', ficha: [['Velocidad', '5 a 6 m/s'], ['Ancho de la cinta', '1,8 a 2,1 m']] },
  MS: { hace: 'Muele el mineral con agua y bolas de acero. Los trozos grandes del mismo mineral ayudan a romper a los chicos.', ficha: [['Diámetro', '11 a 12 m'], ['Potencia', '20 a 24 MW'], ['Giro', '9 a 10 vueltas/min']] },
  MB: { hace: 'Termina la molienda: deja el mineral como arena fina para que el cobre quede suelto de la roca.', ficha: [['Diámetro', '7 a 8 m'], ['Potencia', '12 a 18 MW']] },
  CI: { hace: 'Separa por tamaño: lo fino sale por arriba y va a flotación; lo grueso cae y vuelve al molino.', ficha: [['Presión normal', '70 a 95 kPa'], ['Ciclones por batería', '10 a 14']] },
  FL: { hace: 'Separa el cobre de la roca con burbujas de aire: el sulfuro de cobre se pega a ellas y sube con la espuma.', ficha: [['Volumen por celda', '130 a 300 m³'], ['Recuperación', '84 a 90 %']] },
  CO: { hace: 'Limpia el concentrado en una columna alta: la espuma sube despacio mientras el agua la lava.', ficha: [['Alto', '12 a 14 m'], ['Ley que entrega', '36 a 41 % de cobre']] },
  ES: { hace: 'Le saca el agua al concentrado antes de mandarlo por el ducto: el sólido se hunde y el agua clara rebalsa.', ficha: [['Sólidos al salir', '58 a 66 %']] },
  ER: { hace: 'Recupera el agua del relave antes de mandarlo al tranque. Es la forma más barata de tener agua en el desierto.', ficha: [['Diámetro', '100 a 125 m'], ['Vuelta de las rastras', '8 a 12 min']] },
  BR: { hace: 'Devuelve a la planta el agua que se junta en la laguna del tranque.', ficha: [['Caudal', '400 a 600 l/s']] },
  BA: { hace: 'Flota en la laguna del tranque y toma el agua más clara, la de la superficie.', ficha: [['Bombas', '3']] },
  CR: { hace: 'Separa la arena gruesa del relave para levantar con ella el muro del tranque.', ficha: [['Finos en la arena', 'menos de 20 %']] },
  RI: { hace: 'Moja la pila con solución ácida, gota a gota. La solución baja disolviendo el cobre.', ficha: [['Riego', '8 a 11 l/h por m²'], ['Ciclo', 'meses']] },
  AP: { hace: 'Arma la pila de lixiviación en capas parejas, para que la solución pase por todos lados igual.', ficha: [['Alto de cada capa', '8 a 10 m']] },
  PS: { hace: 'Junta la solución que escurre de las pilas, ya cargada de cobre, antes de mandarla a la planta.', ficha: [['Cobre en la solución', '1,4 a 1,8 g/L']] },
  SX: { hace: 'Pasa el cobre de la solución sucia a una limpia, usando un líquido orgánico que solo atrapa cobre.', ficha: [['Transferencia', '88 a 95 %']] },
  EW: { hace: 'Convierte el cobre disuelto en placas de metal puro: la corriente lo deposita capa por capa.', ficha: [['Pureza', '99,99 %'], ['Cosecha', 'cada 6 a 7 días'], ['Peso por cátodo', '40 a 50 kg']] },
  RC: { hace: 'Transforma la corriente alterna de la red en continua, la que necesitan las celdas de electroobtención.', ficha: [['Corriente', '42 a 48 kA']] },
  FI: { hace: 'Exprime el concentrado entre placas con tela hasta dejarlo casi seco: así se puede guardar y embarcar.', ficha: [['Humedad al salir', '8 a 9,5 %'], ['Ciclo', '10 a 12 min']] },
  BC: { hace: 'Guarda el concentrado bajo techo mientras llega el próximo barco, sin que vuele ni se moje.', ficha: [['Capacidad', '80 a 160 mil t']] },
  CB: { hace: 'Pasa el concentrado de la correa a las bodegas del barco, por un tubo que baja hasta adentro.', ficha: [['Carga', '1.000 a 1.500 t/h'], ['Un barco', '30 a 60 mil t']] },
  DS: { hace: 'Le quita la sal al agua de mar empujándola por membranas. Esa agua sube a la mina y reemplaza la de los pozos.', ficha: [['Presión', '55 a 65 bar'], ['Agua que se aprovecha', '40 a 45 %']] },
  BI: { hace: 'Empuja el agua desalada hacia la mina: 3.100 metros de subida, con otras estaciones en el camino.', ficha: [['Largo del ducto', 'unos 170 km'], ['Subida total', '3.100 m']] },
  GE: { hace: 'Da electricidad al campamento si se corta la red.', ficha: [['Partida', 'menos de 15 s']] },
  PT: { hace: 'Deja el agua apta para beber, cocinar y ducharse en el campamento.', ficha: [['Sistema', 'ósmosis inversa']] },
}

export const saberDe = (codigo: string) => SABER[codigo.split('-')[0]]
