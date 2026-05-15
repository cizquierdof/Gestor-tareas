import { useTasksStore } from '../store/useTasks'
import { useNotification } from '@/shared/composables/useNotification'
import { dueLabel } from '@/shared/utils/dates'

export function useDragDrop() {
  const store = useTasksStore()
  const { notify } = useNotification()

  function onDragStart(event, taskId) {
    event.dataTransfer.setData('text/plain', taskId)
    event.dataTransfer.effectAllowed = 'move'
  }

  function onDragOver(event) {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
  }

  function onDrop(event, colId) {
    event.preventDefault()
    const taskId = event.dataTransfer.getData('text/plain')
    const renewedDue = store.moveTask(taskId, colId)
    if (renewedDue) {
      notify('🔁 Renovada · próximo vencimiento: ' + dueLabel(renewedDue), 'success')
    }
  }

  return { onDragStart, onDragOver, onDrop }
}
