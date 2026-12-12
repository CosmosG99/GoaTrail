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
  if (!name) return 'Unknown area'
  return places[name] ?? name
}

// Reposition existing synthetic locations without changing API coordinates.
export function demoPoint(lat: number, lng: number): [number, number] {
  return lat >= 28.35 && lat <= 28.95 && lng >= 76.75 && lng <= 77.55
    ? [15.48 + (lat - 28.63) * 0.8, 74 + (lng - 77.21) * 0.4]
    : [lat, lng]
}

export function sourcePoint(lat: number, lng: number): [number, number] {
  if (lat < 15.256 || lat > 15.736 || lng < 73.816 || lng > 74.136) return [lat, lng]
  return [28.63 + (lat - 15.48) / 0.8, 77.21 + (lng - 74) / 0.4]
}
