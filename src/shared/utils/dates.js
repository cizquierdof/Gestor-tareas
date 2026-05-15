export function todayISO() {
  return new Date().toISOString().slice(0, 10)
}

export function dmyToISO(str) {
  if (!str || !str.includes('/')) return str || ''
  const [d, m, y] = str.split('/')
  return d && m && y ? `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}` : ''
}

export function daysBetween(dateStr) {
  if (!dateStr) return null
  const today = new Date(todayISO())
  const due = new Date(dateStr)
  return Math.round((due - today) / 86400000)
}

export function dueClass(dateStr, status) {
  if (!dateStr || status === 'done') return ''
  const d = daysBetween(dateStr)
  if (d < 0) return 'overdue'
  if (d <= 2) return 'soon'
  return ''
}

export function dueLabel(dateStr) {
  if (!dateStr) return ''
  const d = daysBetween(dateStr)
  if (d === 0) return 'Hoy'
  if (d === 1) return 'Mañana'
  if (d === -1) return 'Ayer'
  if (d < 0) return `${Math.abs(d)}d atraso`
  if (d <= 7) return `en ${d}d`
  return new Date(dateStr).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' })
}

export function formatDateForTitle(isoDate) {
  if (!isoDate) return ''
  return new Date(isoDate + 'T00:00:00').toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  })
}
