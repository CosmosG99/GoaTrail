const categories: Record<string, string> = {
  theft: 'Account Takeover',
  vehicle_theft: 'Fake Vehicle Listing Fraud',
  chain_snatching: 'UPI Collect Request Fraud',
  robbery: 'Digital Arrest Scam',
  burglary: 'Fake Villa Booking Fraud',
  assault: 'Online Extortion',
  fraud: 'Investment Fraud',
  cybercrime: 'Phishing',
  domestic_violence: 'Cyberstalking',
  murder: 'Ransomware',
  phishing: 'Phishing',
  ransomware: 'Ransomware',
  cyberstalking: 'Cyberstalking',
  upi_fraud: 'UPI Fraud',
  online_job_fraud: 'Online Job Fraud',
  investment_fraud: 'Investment Fraud',
  identity_theft: 'Digital Identity Theft',
}

export function cyberCategory(type: string): string {
  return categories[type.trim().toLowerCase().replace(/\s+/g, '_')] ?? 'Other Cyber Fraud'
}

// Generated demo alerts use legacy names in prose as well as category fields.
const legacyCategories = /\b(?:vehicle[ _]theft|chain[ _]snatching|domestic[ _]violence|thefts?|robber(?:y|ies)|burglar(?:y|ies)|assaults?|murders?)\b/gi
const pluralKeys: Record<string, string> = {
  thefts: 'theft', robberies: 'robbery', burglaries: 'burglary', assaults: 'assault', murders: 'murder',
}

export function cyberDemoText(text: string): string {
  return text.replace(legacyCategories, (match) => cyberCategory(pluralKeys[match.toLowerCase()] ?? match))
    .replace(demoPlaces, (match) => demoPlace(match))
}

const places: Record<string, string> = {
  Delhi: 'Goa', 'New Delhi': 'Goa', 'Connaught Place': 'Panaji', 'Karol Bagh': 'Porvorim',
  Rohini: 'Mapusa', Dwarka: 'Ponda', Saket: 'Margao', 'Lajpat Nagar': 'Vasco da Gama',
  'Defence Colony': 'Verna', Janakpuri: 'Old Goa', Shahdara: 'Bicholim',
}
const demoPlaces = new RegExp(`\\b(?:${Object.keys(places).sort((a, b) => b.length - a.length).join('|')})\\b`, 'g')

export function demoPlace(name: string | null | undefined): string {
  if (!name) return 'Unknown Goa hub'
  return places[name] ?? name
}

interface HubAnchor {
  src: [number, number]
  goa: [number, number]
}

// Exact source district centroids -> real Goa cyber-policing hubs (kept on-land within Goa).
const GOA_HUBS: HubAnchor[] = [
  { src: [28.6315, 77.2166], goa: [15.4909, 73.8278] }, // Connaught Place -> Panaji
  { src: [28.6528, 77.1901], goa: [15.5343, 73.8290] }, // Karol Bagh -> Porvorim
  { src: [28.7400, 77.0676], goa: [15.5915, 73.8090] }, // Rohini -> Mapusa
  { src: [28.6761, 77.2899], goa: [15.5960, 73.9460] }, // Shahdara -> Bicholim
  { src: [28.5922, 77.0463], goa: [15.4026, 74.0079] }, // Dwarka -> Ponda
  { src: [28.6285, 77.0848], goa: [15.5009, 73.9116] }, // Janakpuri -> Old Goa
  { src: [28.5729, 77.2314], goa: [15.3600, 73.9370] }, // Defence Colony -> Verna
  { src: [28.5676, 77.2433], goa: [15.3982, 73.8113] }, // Lajpat Nagar -> Vasco da Gama
  { src: [28.5251, 77.2064], goa: [15.2832, 73.9862] }, // Saket -> Margao
]

const OFFSET_SCALE = 0.35

function nearestHub(lat: number, lng: number, key: 'src' | 'goa'): HubAnchor {
  let best = GOA_HUBS[0]
  let bestDist = Infinity
  for (const hub of GOA_HUBS) {
    const [hLat, hLng] = hub[key]
    const d = (lat - hLat) ** 2 + (lng - hLng) ** 2
    if (d < bestDist) {
      bestDist = d
      best = hub
    }
  }
  return best
}

function isInGoa(lat: number, lng: number): boolean {
  return lat >= 14.90 && lat <= 15.85 && lng >= 73.68 && lng <= 74.35
}

// Reposition existing synthetic locations onto real Goa cyber hubs without changing API coordinates.
export function demoPoint(lat: number, lng: number): [number, number] {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return GOA_HUBS[0].goa
  if (isInGoa(lat, lng)) return [lat, lng]
  if (lat >= 28.0 && lat <= 29.2 && lng >= 76.5 && lng <= 77.8) {
    const hub = nearestHub(lat, lng, 'src')
    const mappedLat = hub.goa[0] + (lat - hub.src[0]) * OFFSET_SCALE
    const mappedLng = hub.goa[1] + (lng - hub.src[1]) * OFFSET_SCALE
    return [
      Math.min(15.72, Math.max(15.10, mappedLat)),
      Math.min(74.20, Math.max(73.76, mappedLng)),
    ]
  }
  // Fallback: keep any stray out-of-state point inside Panaji Cyber Cell bounds.
  return GOA_HUBS[0].goa
}

export function sourcePoint(lat: number, lng: number): [number, number] {
  if (!isInGoa(lat, lng)) return [lat, lng]
  const hub = nearestHub(lat, lng, 'goa')
  return [
    hub.src[0] + (lat - hub.goa[0]) / OFFSET_SCALE,
    hub.src[1] + (lng - hub.goa[1]) / OFFSET_SCALE,
  ]
}
