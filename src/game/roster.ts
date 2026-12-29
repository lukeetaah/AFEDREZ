import type { AiDifficulty, PlayerProfile, PlayerStats, Role } from './types'

export const ROSTER_POOL: PlayerProfile[] = [
  {
    id: 'gato',
    name: 'Nico Díaz',
    nickname: 'El Gato',
    role: 'arquero',
    archetype: 'Arquero Volador',
    bio: 'Vuela de palo a palo antes de que la sueltes.',
    strengths: ['Reflejos felinos', 'Agilidad en los penales'],
    weaknesses: ['Menos cuerpo en el choque'],
    stats: {
      velocidad: 7,
      agilidad: 9,
      control: 8,
      gambeta: 4,
      pase: 6,
      potencia: 6,
      precision: 6,
      fuerza: 5,
      quite: 7,
      resistencia: 8,
    },
  },
  {
    id: 'gigante',
    name: 'Oso Molina',
    nickname: 'El Gigante',
    role: 'arquero',
    archetype: 'Arquero Imponente',
    bio: 'Achica el arco con solo pararse en la línea.',
    strengths: ['Mucha fuerza', 'Seguro de manos'],
    weaknesses: ['Lento para salir'],
    stats: {
      velocidad: 4,
      agilidad: 6,
      control: 7,
      gambeta: 2,
      pase: 5,
      potencia: 8,
      precision: 5,
      fuerza: 9,
      quite: 8,
      resistencia: 7,
    },
  },
  {
    id: 'tanque',
    name: 'Beto Paredes',
    nickname: 'El Tanque',
    role: 'defensor',
    archetype: 'Fuerza Bruta',
    bio: 'No corre mucho, pero cuando te choca terminás en el otro barrio.',
    strengths: ['Aguanta cualquier marca', 'Remate pesadísimo'],
    weaknesses: ['Lento al girar', 'Poca gambeta'],
    stats: {
      velocidad: 4,
      agilidad: 4,
      control: 6,
      gambeta: 4,
      pase: 5,
      potencia: 9,
      precision: 6,
      fuerza: 10,
      quite: 8,
      resistencia: 7,
    },
  },
  {
    id: 'muralla',
    name: 'Fede Sosa',
    nickname: 'El Muralla',
    role: 'defensor',
    archetype: 'Marcador Central',
    bio: 'Si pasa la pelota, no pasa el jugador.',
    strengths: ['Quite limpio', 'Cierra todo atrás'],
    weaknesses: ['Le cuesta gambetear'],
    stats: {
      velocidad: 5,
      agilidad: 5,
      control: 6,
      gambeta: 3,
      pase: 6,
      potencia: 6,
      precision: 5,
      fuerza: 9,
      quite: 10,
      resistencia: 8,
    },
  },
  {
    id: 'pulmon',
    name: 'Pato Gómez',
    nickname: 'El Pulmón',
    role: 'volante',
    archetype: 'Todoterreno',
    bio: 'Corre por tres. Define por uno.',
    strengths: ['No se cansa nunca', 'Presión constante'],
    weaknesses: ['Definición discreta'],
    stats: {
      velocidad: 7,
      agilidad: 7,
      control: 7,
      gambeta: 5,
      pase: 7,
      potencia: 5,
      precision: 5,
      fuerza: 7,
      quite: 9,
      resistencia: 10,
    },
  },
  {
    id: 'zurdo',
    name: 'Mati Juárez',
    nickname: 'El Zurdo',
    role: 'volante',
    archetype: 'Carrilero Técnico',
    bio: 'Le pega con rosca hasta en cancha de tierra.',
    strengths: ['Pase largo limpio', 'Buena pegada'],
    weaknesses: ['Sufre en el cuerpo a cuerpo'],
    stats: {
      velocidad: 7,
      agilidad: 8,
      control: 8,
      gambeta: 7,
      pase: 9,
      potencia: 7,
      precision: 8,
      fuerza: 4,
      quite: 5,
      resistencia: 7,
    },
  },
  {
    id: 'diez',
    name: 'Tomi Morales',
    nickname: 'El 10',
    role: 'enganche',
    archetype: 'Cerebro del Campito',
    bio: 'No aparece durante diez minutos y de golpe te mete un pase imposible.',
    strengths: ['Pases de hasta 4 casillas', 'Control total'],
    weaknesses: ['Poca fuerza física'],
    stats: {
      velocidad: 6,
      agilidad: 8,
      control: 9,
      gambeta: 8,
      pase: 10,
      potencia: 6,
      precision: 8,
      fuerza: 4,
      quite: 4,
      resistencia: 6,
    },
  },
  {
    id: 'firulete',
    name: 'Lucho Vega',
    nickname: 'El Firulete',
    role: 'enganche',
    archetype: 'Gambeteador Puro',
    bio: 'Te gambetea hasta al árbitro.',
    strengths: ['Sale en L hasta con doble marca', 'Agilidad extrema'],
    weaknesses: ['Pierde los choques fuertes'],
    stats: {
      velocidad: 7,
      agilidad: 10,
      control: 9,
      gambeta: 10,
      pase: 7,
      potencia: 5,
      precision: 6,
      fuerza: 3,
      quite: 4,
      resistencia: 7,
    },
  },
  {
    id: 'rayo',
    name: 'Santi Ríos',
    nickname: 'El Rayo',
    role: 'delantero',
    archetype: 'Velocista',
    bio: 'Corre como si estuviera llegando tarde.',
    strengths: ['Conduce 2 casillas', 'Letal con espacio'],
    weaknesses: ['Poca fuerza', 'Se cansa si abusa'],
    stats: {
      velocidad: 10,
      agilidad: 8,
      control: 6,
      gambeta: 7,
      pase: 5,
      potencia: 6,
      precision: 7,
      fuerza: 4,
      quite: 4,
      resistencia: 5,
    },
  },
  {
    id: 'canonero',
    name: 'Rulo Benítez',
    nickname: 'El Cañonero',
    role: 'delantero',
    archetype: 'Artillero',
    bio: 'Tiene una derecha que hace temblar los postes.',
    strengths: ['Remata desde lejos', 'Precisión quirúrgica'],
    weaknesses: ['Lento sin pelota', 'Poca gambeta'],
    stats: {
      velocidad: 5,
      agilidad: 5,
      control: 7,
      gambeta: 4,
      pase: 5,
      potencia: 10,
      precision: 9,
      fuerza: 7,
      quite: 4,
      resistencia: 6,
    },
  },
]

export const DEFAULT_AZUL_SQUAD = ['gato', 'tanque', 'muralla', 'pulmon', 'zurdo', 'diez', 'rayo']
export const DEFAULT_ROJO_SQUAD = ['gigante', 'muralla', 'tanque', 'pulmon', 'zurdo', 'firulete', 'canonero']

export function getProfile(id: string): PlayerProfile | undefined {
  return ROSTER_POOL.find((p) => p.id === id)
}

export function defaultStatsForRole(role: Role): PlayerStats {
  switch (role) {
    case 'arquero':
      return getProfile('gato')!.stats
    case 'defensor':
      return getProfile('muralla')!.stats
    case 'volante':
      return getProfile('pulmon')!.stats
    case 'enganche':
      return getProfile('diez')!.stats
    case 'delantero':
      return getProfile('rayo')!.stats
  }
}

export function evaluateSquadIdentity(profileIds: string[]): { title: string; summary: string } {
  const profiles = profileIds.map(getProfile).filter(Boolean) as PlayerProfile[]
  if (!profiles.length) return { title: 'Sin plantel', summary: 'Elegí 7 jugadores para salir a la cancha.' }
  const avg = (key: keyof PlayerStats) => profiles.reduce((acc, p) => acc + p.stats[key], 0) / profiles.length
  const vel = avg('velocidad')
  const fza = avg('fuerza')
  const pas = avg('pase')
  const pot = avg('potencia')
  const gam = avg('gambeta')

  if (vel >= 7.2 && fza < 5.8) {
    return { title: 'Equipo Eléctrico', summary: 'Vuelan en espacios abiertos, pero sufren si el rival los lleva al choque.' }
  }
  if (fza >= 7.2 && vel < 5.8) {
    return { title: 'Cuadro Pesado y Pegador', summary: 'Muy difícil sacarles la pelota y pegan duro de lejos, aunque les cuesta correr atrás.' }
  }
  if (pas >= 7.2 || gam >= 7.0) {
    return { title: 'Fútbol de Toque y Potrero', summary: 'Arman paredes y gambetas cortas con mucha facilidad.' }
  }
  if (pot >= 7.3) {
    return { title: 'Equipo de Área y Pegada', summary: 'No necesitan llegar hasta abajo del arco para lastimar.' }
  }
  return { title: 'Conjunto Equilibrado', summary: 'Buen balance entre marca, salida limpia y llegada al área.' }
}

export function pickAiSquad(difficulty: AiDifficulty): string[] {
  if (difficulty === 'principiante') {
    return ['gato', 'muralla', 'pulmon', 'zurdo', 'diez', 'firulete', 'rayo']
  }
  if (difficulty === 'normal') {
    return ['gigante', 'tanque', 'muralla', 'pulmon', 'zurdo', 'diez', 'canonero']
  }
  return ['gato', 'tanque', 'muralla', 'pulmon', 'diez', 'firulete', 'canonero']
}
