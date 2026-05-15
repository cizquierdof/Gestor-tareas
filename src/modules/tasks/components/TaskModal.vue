<template>
  <Teleport to="body">
    <div :class="['modal-bg', open && 'active']" @click.self="close">
      <div class="modal">
        <div class="modal-header">
          <span>{{ editingId ? 'Editar tarea' : 'Nueva tarea' }}</span>
          <button class="close-x" @click="close">×</button>
        </div>
        <div class="modal-body">
          <div class="field">
            <label>Título *</label>
            <input ref="titleEl" v-model="form.title" type="text" placeholder="¿Qué hay que hacer?">
          </div>
          <div class="field">
            <label>Anotaciones / descripción</label>
            <RichTextEditor ref="editorEl" />
          </div>
          <div class="row">
            <div class="field">
              <label>Prioridad</label>
              <select v-model="form.priority">
                <option value="low">🟢 Baja</option>
                <option value="med">🟡 Media</option>
                <option value="high">🔴 Alta</option>
              </select>
            </div>
            <div class="field">
              <label>Vencimiento</label>
              <input ref="dueDateEl" type="text" readonly>
            </div>
            <div class="field">
              <label>Estado</label>
              <select v-model="form.status">
                <option value="todo">Por hacer</option>
                <option value="doing">En curso</option>
                <option value="done">Hecho</option>
              </select>
            </div>
          </div>
          <div class="field">
            <div class="recurring-row">
              <label class="recurring-check-label">
                <input type="checkbox" v-model="form.recurring">
                🔁 Tarea periódica
              </label>
              <div :class="['recurring-options', form.recurring && 'show']">
                <select v-model="form.recurringPeriod">
                  <option value="daily">Diariamente</option>
                  <option value="weekly">Semanalmente</option>
                  <option value="monthly">Mensualmente</option>
                  <option value="custom">Cada X días</option>
                </select>
                <input
                  v-model.number="form.recurringDays"
                  :class="['recurring-days-input', form.recurringPeriod === 'custom' && 'show']"
                  type="number" min="1" placeholder="días"
                >
              </div>
            </div>
          </div>
          <div class="field">
            <label>Etiquetas</label>
            <TagsWidget v-model="workingTags" />
          </div>
          <div class="field">
            <label>Subtareas</label>
            <div class="subtask-list">
              <SubtaskItem
                v-for="sub in workingSubtasks"
                :key="sub.id"
                :subtask="sub"
                @edit="openSubtaskModal(sub.id)"
                @delete="deleteSubtask"
                @toggle="toggleSubtask"
              />
            </div>
            <button style="margin-top:6px;font-size:12px;" @click="openSubtaskModal(null)">+ Añadir subtarea</button>
          </div>
        </div>
        <div class="modal-footer">
          <button v-if="editingId" class="danger" style="margin-right:auto" @click="onDelete">Eliminar</button>
          <button @click="close">Cancelar</button>
          <button class="primary" @click="onSave">Guardar</button>
        </div>
      </div>
    </div>

    <SubtaskModal
      ref="subtaskModalEl"
      :open="subtaskModalOpen"
      @close="subtaskModalOpen = false"
      @save="applySubtask"
      @delete="removeSubtask"
    />
  </Teleport>
</template>

<script setup>
import { ref, reactive, nextTick, onMounted, onBeforeUnmount } from 'vue'
import RichTextEditor from './RichTextEditor.vue'
import TagsWidget from './TagsWidget.vue'
import SubtaskItem from './SubtaskItem.vue'
import SubtaskModal from './SubtaskModal.vue'
import { useTasksStore } from '@/modules/tasks/store/useTasks'
import { useNotification } from '@/shared/composables/useNotification'
import { uid } from '@/shared/utils/uid'
import { dueLabel, formatDateForTitle, todayISO } from '@/shared/utils/dates'
import { Spanish } from 'flatpickr/dist/l10n/es.js'
import flatpickr from 'flatpickr'

const props = defineProps({ open: Boolean })
const emit = defineEmits(['close'])

const store = useTasksStore()
const { notify } = useNotification()

const titleEl = ref(null)
const editorEl = ref(null)
const dueDateEl = ref(null)
const subtaskModalEl = ref(null)
const subtaskModalOpen = ref(false)

const editingId = ref(null)
const workingTags = ref([])
const workingSubtasks = ref([])

const form = reactive({
  title: '',
  priority: 'med',
  due: '',
  status: 'todo',
  recurring: false,
  recurringPeriod: 'weekly',
  recurringDays: 7
})

let fpDue = null

onMounted(() => {
  fpDue = flatpickr(dueDateEl.value, {
    dateFormat: 'Y-m-d',
    locale: Spanish,
    allowInput: false,
    disableMobile: false,
    onChange: ([date]) => { form.due = date ? date.toISOString().slice(0, 10) : '' }
  })
})

onBeforeUnmount(() => { fpDue?.destroy() })

function openForNew(defaultStatus = 'todo') {
  editingId.value = null
  form.title = ''
  form.priority = 'med'
  form.due = ''
  form.status = defaultStatus
  form.recurring = false
  form.recurringPeriod = 'weekly'
  form.recurringDays = 7
  workingTags.value = []
  workingSubtasks.value = []
  fpDue?.clear()
  nextTick(() => {
    editorEl.value?.setContent('')
    titleEl.value?.focus()
  })
}

function openForEdit(task) {
  editingId.value = task.id
  form.title = task.title
  form.priority = task.priority || 'med'
  form.due = task.due || ''
  form.status = task.status
  form.recurring = !!task.recurring
  form.recurringPeriod = task.recurringPeriod || 'weekly'
  form.recurringDays = task.recurringDays || 7
  workingTags.value = [...(task.tags || [])]
  workingSubtasks.value = (task.subtasks || []).map(s => ({
    id: s.id || uid(),
    title: s.title || s.text || '',
    notes: s.notes || '',
    due: s.due || null,
    done: !!s.done
  }))
  if (task.due) fpDue?.setDate(task.due, false)
  else fpDue?.clear()
  nextTick(() => {
    editorEl.value?.setContent(task.notes || '')
    titleEl.value?.focus()
  })
}

function close() { emit('close') }

function onSave() {
  if (!form.title.trim()) { notify('El título es obligatorio', 'warning'); return }

  const data = {
    title: form.title.trim(),
    notes: editorEl.value?.getContent() || '',
    priority: form.priority,
    due: form.due || null,
    status: form.status,
    tags: [...workingTags.value],
    subtasks: workingSubtasks.value.filter(s => (s.title || '').trim()),
    recurring: form.recurring,
    recurringPeriod: form.recurringPeriod || 'weekly',
    recurringDays: parseInt(form.recurringDays) || 7
  }

  if (editingId.value) {
    const t = store.tasks.find(x => x.id === editingId.value)
    const wasDone = t.status === 'done'
    store.updateTask(editingId.value, data)
    const updated = store.tasks.find(x => x.id === editingId.value)
    if (data.status === 'done' && !wasDone) {
      updated.completedAt = new Date().toISOString()
      if (updated.recurring) {
        const newDue = _renewRecurringInline(updated, data.title)
        store.persist()
        notify('🔁 Renovada · próximo vencimiento: ' + dueLabel(newDue), 'success')
        close()
        return
      }
    }
    if (data.status !== 'done') {
      updated.completedAt = null
      updated.archived = false
      store.persist()
    }
    notify('Tarea actualizada', 'success')
  } else {
    store.addTask(data)
    notify('Tarea creada', 'success')
  }
  close()
}

function _renewRecurringInline(t, baseTitle) {
  const dateLabel = formatDateForTitle(t.due || todayISO())
  t.title = `${baseTitle} (${dateLabel})`
  t.archived = true
  if (!t.completedAt) t.completedAt = new Date().toISOString()
  const base = new Date((t.due || todayISO()) + 'T00:00:00Z')
  if (t.recurringPeriod === 'daily') base.setUTCDate(base.getUTCDate() + 1)
  else if (t.recurringPeriod === 'weekly') base.setUTCDate(base.getUTCDate() + 7)
  else if (t.recurringPeriod === 'monthly') base.setUTCMonth(base.getUTCMonth() + 1)
  else if (t.recurringPeriod === 'custom') base.setUTCDate(base.getUTCDate() + (parseInt(t.recurringDays) || 7))
  const newDue = base.toISOString().slice(0, 10)
  store.addTask({
    title: baseTitle,
    notes: t.notes,
    priority: t.priority,
    due: newDue,
    status: 'doing',
    tags: [...(t.tags || [])],
    subtasks: (t.subtasks || []).map(s => ({ ...s, done: false, id: uid() })),
    recurring: true,
    recurringPeriod: t.recurringPeriod,
    recurringDays: t.recurringDays
  })
  return newDue
}

function onDelete() {
  if (!editingId.value) return
  const t = store.tasks.find(x => x.id === editingId.value)
  if (!t) return
  if (!confirm('¿Eliminar esta tarea? Si está completada se conservará en el historial; si no, se borrará.')) return
  if (t.status === 'done' || t.completedAt) {
    store.updateTask(editingId.value, { archived: true })
    notify('Tarea archivada (sigue en historial)', 'success')
  } else {
    store.removeTask(editingId.value)
    notify('Tarea eliminada', 'danger')
  }
  close()
}

function openSubtaskModal(subId) {
  subtaskModalOpen.value = true
  nextTick(() => {
    if (subId) {
      const sub = workingSubtasks.value.find(s => s.id === subId)
      if (sub) subtaskModalEl.value?.openForEdit(sub)
    } else {
      subtaskModalEl.value?.openForNew()
    }
  })
}

function applySubtask(sub) {
  const idx = workingSubtasks.value.findIndex(s => s.id === sub.id)
  if (idx >= 0) workingSubtasks.value[idx] = sub
  else workingSubtasks.value.push(sub)
}

function removeSubtask(subId) {
  workingSubtasks.value = workingSubtasks.value.filter(s => s.id !== subId)
}

function deleteSubtask(subId) {
  if (!confirm('¿Eliminar esta subtarea?')) return
  workingSubtasks.value = workingSubtasks.value.filter(s => s.id !== subId)
}

function toggleSubtask({ id, done }) {
  const s = workingSubtasks.value.find(x => x.id === id)
  if (s) s.done = done
}

defineExpose({ openForNew, openForEdit })
</script>
