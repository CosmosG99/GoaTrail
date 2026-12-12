import { cyberCategory } from './cyberDemo'

export const NODE_COLORS: Record<string, string> = {
  crime: '#58a6ff',
  vehicle: '#d29922',
  phone: '#bc8cff',
  upi: '#3fb950',
  account: '#39c5cf',
  series: '#f85149',
}

export const NODE_LABELS: Record<string, string> = {
  crime: 'Fraud Case',
  vehicle: 'Asset / Vehicle ID',
  phone: 'Phone',
  upi: 'UPI ID',
  account: 'Bank Account',
  series: 'Fraud Ring',
}

export const CRIME_COLORS: Record<string, string> = {
  theft: '#58a6ff',
  vehicle_theft: '#79c0ff',
  chain_snatching: '#ff7b72',
  robbery: '#f85149',
  burglary: '#d29922',
  assault: '#ffa657',
  fraud: '#3fb950',
  cybercrime: '#56d364',
  domestic_violence: '#bc8cff',
  murder: '#ff4d4d',
}

export const CRIME_TYPES = Object.keys(CRIME_COLORS)
export const crimeColor = (type: string) => CRIME_COLORS[type] ?? '#8b949e'

const MAP_CATEGORY_COLORS: Record<string, string> = {
  'Account Takeover': '#3d8dff',
  'Fake Vehicle Listing Fraud': '#38bdf8',
  'UPI Collect Request Fraud': '#e879f9',
  'Digital Arrest Scam': '#f05252',
  'Fake Villa Booking Fraud': '#facc15',
  'Online Extortion': '#f58a3b',
  'Investment Fraud': '#4ade80',
  Phishing: '#21c6b5',
  Cyberstalking: '#a78bfa',
  Ransomware: '#f472a8',
  'UPI Fraud': '#c27752',
  'Online Job Fraud': '#a8d348',
  'Digital Identity Theft': '#8b93ef',
}

export function crimeMapCategory(type: string) {
  const label = cyberCategory(type)
  return { label, color: MAP_CATEGORY_COLORS[label] ?? '#94a3b8' }
}
