<template>
  <AppHeader @new-task="boardEl?.openNew()" />
  <KanbanBoard ref="boardEl" />
  <AppFooter />
  <Notification />
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import AppHeader from '@/shared/components/AppHeader.vue'
import AppFooter from '@/shared/components/AppFooter.vue'
import Notification from '@/shared/components/Notification.vue'
import KanbanBoard from '@/modules/tasks/components/KanbanBoard.vue'
import { useTasksStore } from '@/modules/tasks/store/useTasks'
import { useDueAlerts } from '@/modules/tasks/composables/useDueAlerts'

const store = useTasksStore()
const { check, requestPermission } = useDueAlerts()
const boardEl = ref(null)

watch(() => store.theme, theme => {
  document.body.classList.toggle('light', theme === 'light')
}, { immediate: true })

let alertInterval = null

onMounted(() => {
  store.initDemoData()
  requestPermission()
  check()
  alertInterval = setInterval(check, 3600000)

  document.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  clearInterval(alertInterval)
  document.removeEventListener('keydown', handleKeydown)
})

function handleKeydown(e) {
  if (e.key === 'Escape') return
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') return
  if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
    e.preventDefault()
    document.querySelector('.search')?.focus()
    return
  }
  if ((e.ctrlKey || e.metaKey) && (e.key === '+' || e.key === 'Add')) {
    e.preventDefault()
    const anyModal = document.querySelector('.modal-bg.active')
    if (!anyModal) boardEl.value?.openNew()
  }
}
</script>
