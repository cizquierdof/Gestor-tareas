<template>
  <div class="column" :data-col="col.id">
    <div class="column-header">
      <span>{{ col.title }}</span>
      <span class="count">{{ tasks.length }}</span>
    </div>
    <div
      class="column-body"
      :class="{ 'drag-over': dragOver }"
      @dragover.prevent="dragOver = true"
      @dragleave="dragOver = false"
      @drop="onDrop"
    >
      <TaskCard
        v-for="task in tasks"
        :key="task.id"
        :task="task"
        @edit="emit('edit', $event)"
        @done="emit('done', $event)"
      />
    </div>
    <button v-if="col.id !== 'archived'" class="add-task-btn" @click="emit('add', col.id)">
      + Añadir tarea
    </button>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import TaskCard from './TaskCard.vue'
import { useDragDrop } from '@/modules/tasks/composables/useDragDrop'

const props = defineProps({
  col: { type: Object, required: true },
  tasks: { type: Array, default: () => [] }
})
const emit = defineEmits(['edit', 'done', 'add'])

const dragOver = ref(false)
const { onDrop: dropHandler } = useDragDrop()

function onDrop(e) {
  dragOver.value = false
  dropHandler(e, props.col.id)
}
</script>
