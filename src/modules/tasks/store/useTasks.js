import { defineStore } from 'pinia'
import { ref, reactive, computed } from 'vue'
import { uid } from '@/shared/utils/uid'
import { todayISO, daysBetween, formatDateForTitle } from '@/shared/utils/dates'
import { stripHtml } from '@/shared/utils/html'

const STORAGE_KEY = 'planificador_kanban_v1'

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw)
  } catch (e) {}
  return { tasks: [], theme: 'dark', notifiedToday: [] }
}

export const useTasksStore = defineStore('tasks', () => {
  const saved = loadState()
  const tasks = ref(saved.tasks || [])
  const theme = ref(saved.theme || 'dark')
  const notifiedToday = ref(saved.notifiedToday || [])

  const filters = reactive({
    priority: '',
    tag: '',
    from: '',
    to: '',
    search: ''
  })

  function persist() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      tasks: tasks.value,
      theme: theme.value,
      notifiedToday: notifiedToday.value
    }))
  }

  function toggleTheme() {
    theme.value = theme.value === 'dark' ? 'light' : 'dark'
    persist()
  }

  function getAllTags() {
    const set = new Set()
    tasks.value.forEach(t => (t.tags || []).forEach(g => g && set.add(g)))
    return [...set].sort()
  }

  const activeTasks = computed(() => {
    return tasks.value.filter(t => {
      if (t.archived) return false
      if (filters.priority && t.priority !== filters.priority) return false
      if (filters.tag && !(t.tags || []).includes(filters.tag)) return false
      if (filters.from && t.due && t.due < filters.from) return false
      if (filters.to && t.due && t.due > filters.to) return false
      return true
    })
  })

  const archivedTasks = computed(() => {
    const q = filters.search.toLowerCase().trim()
    return tasks.value.filter(t => {
      if (!t.archived) return false
      if (q) {
        const hay = (t.title + ' ' + stripHtml(t.notes || '') + ' ' + (t.tags || []).join(' ')).toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  })

  const hasActiveFilters = computed(() =>
    !!(filters.priority || filters.tag || filters.from || filters.to)
  )

  const stats = computed(() => {
    const total = tasks.value.length
    const active = tasks.value.filter(t => !t.archived && t.status !== 'done').length
    const completed = tasks.value.filter(t => t.archived || t.status === 'done').length
    return { total, active, completed }
  })

  function addTask(data) {
    const newTask = {
      id: uid(),
      ...data,
      createdAt: new Date().toISOString(),
      completedAt: data.status === 'done' ? new Date().toISOString() : null,
      archived: false
    }
    tasks.value.push(newTask)
    persist()
    return newTask
  }

  function updateTask(id, data) {
    const t = tasks.value.find(x => x.id === id)
    if (!t) return
    Object.assign(t, data)
    persist()
  }

  function removeTask(id) {
    tasks.value = tasks.value.filter(t => t.id !== id)
    persist()
  }

  function markDone(id) {
    const t = tasks.value.find(x => x.id === id)
    if (!t || t.archived) return null
    const baseTitle = t.title
    let renewedDue = null
    if (t.status !== 'done') {
      t.status = 'done'
      t.completedAt = new Date().toISOString()
      if (t.recurring) renewedDue = _renewRecurring(t, baseTitle)
    } else {
      t.archived = true
      if (!t.completedAt) t.completedAt = new Date().toISOString()
      if (t.recurring) renewedDue = _renewRecurring(t, baseTitle)
    }
    persist()
    return renewedDue
  }

  function moveTask(id, newCol) {
    const t = tasks.value.find(x => x.id === id)
    if (!t) return null
    const wasArchived = t.archived
    const wasStatus = t.status
    const wasDone = t.status === 'done'
    let renewedDue = null

    if (newCol === 'archived') {
      t.archived = true
      t.status = 'done'
      if (!t.completedAt) {
        const baseTitle = t.title
        t.completedAt = new Date().toISOString()
        if (t.recurring) renewedDue = _renewRecurring(t, baseTitle)
      }
    } else {
      t.archived = false
      t.status = newCol
      if (newCol === 'done' && !wasDone) {
        const baseTitle = t.title
        t.completedAt = new Date().toISOString()
        if (t.recurring) renewedDue = _renewRecurring(t, baseTitle)
      }
      if (newCol !== 'done') t.completedAt = null
    }
    if (wasArchived !== t.archived || wasStatus !== t.status || renewedDue) {
      persist()
    }
    return renewedDue
  }

  function _computeNextDue(dueDateISO, period, customDays) {
    const base = new Date((dueDateISO || todayISO()) + 'T00:00:00Z')
    if (period === 'daily') base.setUTCDate(base.getUTCDate() + 1)
    else if (period === 'weekly') base.setUTCDate(base.getUTCDate() + 7)
    else if (period === 'monthly') base.setUTCMonth(base.getUTCMonth() + 1)
    else if (period === 'custom') base.setUTCDate(base.getUTCDate() + (parseInt(customDays) || 7))
    return base.toISOString().slice(0, 10)
  }

  function _renewRecurring(t, baseTitle) {
    const dateLabel = formatDateForTitle(t.due || todayISO())
    t.title = `${baseTitle} (${dateLabel})`
    t.archived = true
    if (!t.completedAt) t.completedAt = new Date().toISOString()
    const newDue = _computeNextDue(t.due, t.recurringPeriod, t.recurringDays)
    const newTask = {
      id: uid(),
      title: baseTitle,
      notes: t.notes,
      priority: t.priority,
      due: newDue,
      status: 'doing',
      tags: [...(t.tags || [])],
      subtasks: (t.subtasks || []).map(s => ({ ...s, done: false, id: uid() })),
      createdAt: new Date().toISOString(),
      completedAt: null,
      archived: false,
      recurring: true,
      recurringPeriod: t.recurringPeriod,
      recurringDays: t.recurringDays
    }
    tasks.value.push(newTask)
    return newDue
  }

  function importData(data) {
    if (!Array.isArray(data.tasks)) throw new Error('Formato inválido')
    tasks.value = data.tasks
    if (data.theme) theme.value = data.theme
    persist()
  }

  function exportData() {
    return { tasks: tasks.value, theme: theme.value, notifiedToday: notifiedToday.value }
  }

  function markNotifiedToday(keys) {
    notifiedToday.value = [todayISO(), keys]
    persist()
  }

  function initDemoData() {
    if (tasks.value.length === 0) {
      tasks.value = [
        {
          id: uid(),
          title: '¡Bienvenido! Haz click en una tarjeta para editarla',
          notes: 'Atajos: Ctrl++ = nueva tarea, Ctrl+K = buscar, Ctrl+Enter = guardar, Esc = cerrar',
          priority: 'med',
          status: 'todo',
          tags: ['ejemplo'],
          subtasks: [
            { id: uid(), title: 'Crear tu primera tarea', notes: '', due: null, done: false },
            { id: uid(), title: 'Probar arrastrar entre columnas', notes: '', due: null, done: false }
          ],
          createdAt: new Date().toISOString(),
          due: null,
          archived: false,
          completedAt: null,
          recurring: false
        },
        {
          id: uid(),
          title: 'Probar el historial completo',
          notes: 'A diferencia de Todoist, aquí TODAS las tareas completadas se guardan para siempre.',
          priority: 'low',
          status: 'done',
          tags: ['ejemplo'],
          subtasks: [],
          createdAt: new Date().toISOString(),
          completedAt: new Date().toISOString(),
          due: null,
          archived: false,
          recurring: false
        }
      ]
      persist()
    }
  }

  return {
    tasks,
    theme,
    notifiedToday,
    filters,
    activeTasks,
    archivedTasks,
    hasActiveFilters,
    stats,
    persist,
    toggleTheme,
    getAllTags,
    addTask,
    updateTask,
    removeTask,
    markDone,
    moveTask,
    importData,
    exportData,
    markNotifiedToday,
    initDemoData
  }
})
