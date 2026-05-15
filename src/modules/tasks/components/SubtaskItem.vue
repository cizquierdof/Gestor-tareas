<template>
  <div :class="['subtask-item', subtask.done && 'done']">
    <input type="checkbox" :checked="subtask.done" @change="toggle" title="Marcar como completada">
    <span class="title" title="Clic para editar" @click="emit('edit', subtask.id)">
      {{ subtask.title || '' }}<em v-if="!subtask.title" style="color:var(--text-dim)">Sin título</em>
    </span>
    <span v-if="subtask.notes" class="has-notes" title="Tiene anotaciones">📝</span>
    <span v-if="subtask.due" :class="['due-chip', dueClass(subtask.due, subtask.done ? 'done' : 'todo')]">
      📅 {{ dueLabel(subtask.due) }}
    </span>
    <button class="icon-btn" @click="emit('edit', subtask.id)" title="Editar">✏</button>
    <button class="icon-btn" @click="emit('delete', subtask.id)" title="Eliminar">×</button>
  </div>
</template>

<script setup>
import { dueClass, dueLabel } from '@/shared/utils/dates'

const props = defineProps({ subtask: { type: Object, required: true } })
const emit = defineEmits(['edit', 'delete', 'toggle'])

function toggle(e) {
  emit('toggle', { id: props.subtask.id, done: e.target.checked })
}
</script>
