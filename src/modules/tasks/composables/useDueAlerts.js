import { useTasksStore } from '../store/useTasks'
import { useNotification } from '@/shared/composables/useNotification'
import { todayISO, daysBetween } from '@/shared/utils/dates'

export function useDueAlerts() {
  const store = useTasksStore()
  const { notify } = useNotification()

  function check() {
    const pending = store.tasks.filter(t => t.status !== 'done' && !t.archived && t.due)
    const overdue = pending.filter(t => daysBetween(t.due) < 0)
    const todayDue = pending.filter(t => daysBetween(t.due) === 0)
    const soon = pending.filter(t => { const d = daysBetween(t.due); return d > 0 && d <= 2 })

    const messages = []
    if (overdue.length) messages.push({ msg: `⚠ Tienes ${overdue.length} tarea${overdue.length > 1 ? 's' : ''} atrasada${overdue.length > 1 ? 's' : ''}`, type: 'danger' })
    if (todayDue.length) messages.push({ msg: `📅 ${todayDue.length} tarea${todayDue.length > 1 ? 's' : ''} vence${todayDue.length > 1 ? 'n' : ''} hoy`, type: 'warning' })
    if (soon.length) messages.push({ msg: `⏰ ${soon.length} tarea${soon.length > 1 ? 's' : ''} vence${soon.length > 1 ? 'n' : ''} en los próximos 2 días`, type: 'warning' })

    messages.forEach((m, i) => setTimeout(() => notify(m.msg, m.type), i * 4000))

    const today = todayISO()
    const alreadyNotified = Array.isArray(store.notifiedToday) &&
      store.notifiedToday[0] === today &&
      (store.notifiedToday[1] || []).includes('native')

    if ('Notification' in window && Notification.permission === 'granted' && !alreadyNotified) {
      if (overdue.length || todayDue.length) {
        new Notification('Gestor de Tareas Kanban', {
          body: [
            overdue.length ? `${overdue.length} atrasadas` : '',
            todayDue.length ? `${todayDue.length} vencen hoy` : ''
          ].filter(Boolean).join(' · '),
          icon: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">📋</text></svg>'
        })
        store.markNotifiedToday(['native'])
      }
    }
  }

  function requestPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission()
    }
  }

  return { check, requestPermission }
}
