import { ref, reactive } from 'vue'
import { uid } from '@/shared/utils/uid'
import { useTasksStore } from '../store/useTasks'
import { useNotification } from '@/shared/composables/useNotification'

export function useTaskForm() {
  const store = useTasksStore()
  const { notify } = useNotification()

  const editingId = ref(null)
  const workingTags = ref([])
  const workingSubtasks = ref([])

  const form = reactive({
    title: '',
    notes: '',
    priority: 'med',
    due: '',
    status: 'todo',
    recurring: false,
    recurringPeriod: 'weekly',
    recurringDays: 7
  })

  function openForNew(defaultStatus = 'todo') {
    editingId.value = null
    form.title = ''
    form.notes = ''
    form.priority = 'med'
    form.due = ''
    form.status = defaultStatus
    form.recurring = false
    form.recurringPeriod = 'weekly'
    form.recurringDays = 7
    workingTags.value = []
    workingSubtasks.value = []
  }

  function openForEdit(task) {
    editingId.value = task.id
    form.title = task.title
    form.notes = task.notes || ''
    form.priority = task.priority || 'med'
    form.due = task.due || ''
    form.status = task.status
    form.recurring = !!task.recurring
    form.recurringPeriod = task.recurringPeriod || 'weekly'
    form.recurringDays = task.recurringDays || 7
    workingTags.value = [...(task.tags || [])]
    workingSubtasks.value = (task.subtasks || []).map(s => migrateSubtask(s)).filter(Boolean)
  }

  function migrateSubtask(s) {
    if (!s) return null
    return {
      id: s.id || uid(),
      title: s.title || s.text || '',
      notes: s.notes || '',
      due: s.due || null,
      done: !!s.done
    }
  }

  function save() {
    if (!form.title.trim()) {
      notify('El título es obligatorio', 'warning')
      return false
    }
    const data = {
      title: form.title.trim(),
      notes: form.notes,
      priority: form.priority,
      due: form.due || null,
      status: form.status,
      tags: [...workingTags.value],
      subtasks: workingSubtasks.value
        .filter(s => (s.title || '').trim())
        .map(s => ({ ...s, title: s.title.trim() })),
      recurring: form.recurring,
      recurringPeriod: form.recurringPeriod || 'weekly',
      recurringDays: parseInt(form.recurringDays) || 7
    }

    if (editingId.value) {
      const t = store.tasks.find(x => x.id === editingId.value)
      const wasDone = t.status === 'done'
      const baseTitle = data.title
      store.updateTask(editingId.value, data)
      if (data.status === 'done' && !wasDone) {
        const updated = store.tasks.find(x => x.id === editingId.value)
        updated.completedAt = new Date().toISOString()
        if (updated.recurring) {
          store._renewRecurring?.(updated, baseTitle)
          store.persist()
          return 'renewed'
        }
      }
      if (data.status !== 'done') {
        const updated = store.tasks.find(x => x.id === editingId.value)
        if (updated) { updated.completedAt = null; updated.archived = false }
        store.persist()
      }
      notify('Tarea actualizada', 'success')
    } else {
      store.addTask(data)
      notify('Tarea creada', 'success')
    }
    return true
  }

  function deleteTask() {
    if (!editingId.value) return false
    const t = store.tasks.find(x => x.id === editingId.value)
    if (!t) return false
    if (!confirm('¿Eliminar esta tarea? Si está completada se conservará en el historial; si no, se borrará.')) return false
    if (t.status === 'done' || t.completedAt) {
      store.updateTask(editingId.value, { archived: true })
      notify('Tarea archivada (sigue en historial)', 'success')
    } else {
      store.removeTask(editingId.value)
      notify('Tarea eliminada', 'danger')
    }
    return true
  }

  return {
    editingId,
    form,
    workingTags,
    workingSubtasks,
    openForNew,
    openForEdit,
    migrateSubtask,
    save,
    deleteTask
  }
}
