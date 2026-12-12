import { format, formatDistanceToNow, parseISO } from 'date-fns'
import { cyberCategory } from '@/lib/cyberDemo'
import { COLORS } from '@/lib/theme'
import type { AlertSeverity, CrimeSeverity, UserRole } from '@/types'

export function formatDate(iso: string, fmt = 'dd MMM yyyy, HH:mm') {
  try {
    return format(parseISO(iso), fmt)
  } catch {
    return iso
  }
}

export function timeAgo(iso: string) {
  try {
    return formatDistanceToNow(parseISO(iso), { addSuffix: true })
  } catch {
    return iso
  }
}

export function severityColorHex(severity: AlertSeverity | string): string {
  const map: Record<string, string> = {
    low: COLORS.sevLow,
    medium: COLORS.sevMedium,
    high: COLORS.sevHigh,
    critical: COLORS.sevCritical,
  }
  return map[severity] ?? COLORS.sevMedium
}

export function severityLabel(s: CrimeSeverity | number): string {
  const labels = ['', 'Very Low', 'Low', 'Medium', 'High', 'Critical']
  return labels[s] ?? 'Unknown'
}

export function riskColor(score: number): string {
  if (score < 20) return COLORS.sevLow
  if (score < 45) return COLORS.sevMedium
  if (score < 70) return COLORS.sevHigh
  return COLORS.sevCritical
}

export function roleLabel(role: UserRole | string): string {
  const map: Record<string, string> = {
    admin: 'Administrator',
    police: 'Police Officer',
    analyst: 'Cyber Analyst',
    readonly: 'Read Only',
  }
  return map[role] ?? role
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-IN').format(n)
}

export const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
})

export function crimeTypeLabel(type: string): string {
  return cyberCategory(type)
}

export function monthName(m: number): string {
  return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1] ?? ''
}
