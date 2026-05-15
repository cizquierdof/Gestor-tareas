<template>
  <div
    :class="['card', task.archived && 'archived']"
    draggable="true"
    :data-priority="task.priority || 'med'"
    @click="emit('edit', task.id)"
    @dragstart="onDragStart"
    @dragend="dragging = false"
  >
    <div class="card-top">
      <div class="card-title">{{ task.title }}</div>
      <button
        v-if="!task.archived"
        class="card-done-btn"
        :title="task.status === 'done' ? 'Archivar' : 'Marcar como hecha'"
        @click.stop="emit('done', task.id)"
      >{{ task.status === 'done' ? '📦' : '✓' }}</button>
    </div>
    <div class="card-meta">
      <span v-for="tag in visibleTags" :key="tag" class="tag">{{ tag }}</span>
      <span v-if="dateChip" :class="['due', dateChipClass]" v-html="dateChip"></span>
      <span v-if="task.notes" class="due">📝</span>
      <span v-if="task.recurring && !task.archived" class="due" title="Tarea periódica">🔁</span>
    </div>
    <template v-if="subTotal">
      <div class="subtask-count">{{ subDone }}/{{ subTotal }} subtareas</div>
      <div class="progress-bar">
        <div class="progress-fill" :style="{ width: (subTotal ? subDone / subTotal * 100 : 0) + '%' }"></div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useDragDrop } from '@/modules/tasks/composables/useDragDrop'
import { dueClass, dueLabel } from '@/shared/utils/dates'

const props = defineProps({ task: { type: Object, required: true } })
const emit = defineEmits(['edit', 'done'])

const dragging = ref(false)
const { onDragStart: dragStart } = useDragDrop()

function onDragStart(e) {
  dragging.value = true
  dragStart(e, props.task.id)
}

const visibleTags = computed(() => (props.task.tags || []).filter(Boolean).slice(0, 3))
const subDone = computed(() => (props.task.subtasks || []).filter(s => s.done).length)
const subTotal = computed(() => (props.task.subtasks || []).length)

const dateChipClass = computed(() => {
  if (props.task.archived && props.task.completedAt) return ''
  return dueClass(props.task.due, props.task.status)
})

const dateChip = computed(() => {
  if (props.task.archived && props.task.completedAt) {
    const d = new Date(props.task.completedAt).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })
    return `✓ ${d}`
  }
  if (props.task.due) return `📅 ${dueLabel(props.task.due)}`
  return ''
})
</script>
