<template>
  <main id="board">
    <KanbanColumn
      v-for="col in COLUMNS"
      :key="col.id"
      :col="col"
      :tasks="columnTasks(col.id)"
      @edit="openEdit"
      @done="onDone"
      @add="openNew"
    />
  </main>

  <TaskModal
    ref="taskModalEl"
    :open="modalOpen"
    @close="modalOpen = false"
  />
</template>

<script setup>
import { ref, computed, nextTick } from 'vue'
import { useTasksStore } from '@/modules/tasks/store/useTasks'
import { useNotification } from '@/shared/composables/useNotification'
import { dueLabel } from '@/shared/utils/dates'
import KanbanColumn from './KanbanColumn.vue'
import TaskModal from './TaskModal.vue'

const COLUMNS = [
  { id: 'todo',     title: '📥 Por hacer' },
  { id: 'doing',    title: '⚡ En curso'  },
  { id: 'done',     title: '✅ Hecho'     },
  { id: 'archived', title: '📦 Archivadas' }
]

const store = useTasksStore()
const { notify } = useNotification()

const modalOpen = ref(false)
const taskModalEl = ref(null)

const sortFn = (a, b) => {
  const pri = { high: 0, med: 1, low: 2 }
  if (a.priority !== b.priority) return pri[a.priority] - pri[b.priority]
  if (a.due && b.due) return a.due.localeCompare(b.due)
  if (a.due) return -1
  if (b.due) return 1
  return (b.createdAt || '').localeCompare(a.createdAt || '')
}

function columnTasks(colId) {
  if (colId === 'archived') {
    return [...store.archivedTasks].sort((a, b) =>
      (b.completedAt || b.createdAt || '').localeCompare(a.completedAt || a.createdAt || '')
    )
  }
  return [...store.activeTasks.filter(t => t.status === colId)].sort(sortFn)
}

function openNew(defaultStatus = 'todo') {
  modalOpen.value = true
  nextTick(() => taskModalEl.value?.openForNew(defaultStatus))
}

function openEdit(taskId) {
  const task = store.tasks.find(t => t.id === taskId)
  if (!task) return
  modalOpen.value = true
  nextTick(() => taskModalEl.value?.openForEdit(task))
}

function onDone(taskId) {
  const renewedDue = store.markDone(taskId)
  if (renewedDue) {
    notify('🔁 Renovada · próximo vencimiento: ' + dueLabel(renewedDue), 'success')
  } else {
    const t = store.tasks.find(x => x.id === taskId)
    notify(t?.archived ? 'Tarea archivada' : 'Tarea completada', 'success')
  }
}

defineExpose({ openNew })
</script>
