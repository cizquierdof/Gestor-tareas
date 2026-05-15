<template>
  <Teleport to="body">
    <div :class="['modal-bg', open && 'active']" style="z-index:1100;" @click.self="close">
      <div class="modal" style="max-width:560px;">
        <div class="modal-header">
          <span>{{ editingSubId ? 'Editar subtarea' : 'Nueva subtarea' }}</span>
          <button class="close-x" @click="close">×</button>
        </div>
        <div class="modal-body">
          <div class="field">
            <label>Título *</label>
            <input v-model="form.title" type="text" placeholder="¿Qué hay que hacer?">
          </div>
          <div class="field">
            <label>Anotaciones / descripción</label>
            <RichTextEditor ref="editorEl" />
          </div>
          <div class="row">
            <div class="field">
              <label>Vencimiento</label>
              <input ref="dueDateEl" type="text" readonly>
            </div>
            <div class="field">
              <label>Estado</label>
              <select v-model="form.done">
                <option :value="false">Pendiente</option>
                <option :value="true">Completada</option>
              </select>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button v-if="editingSubId" class="danger" style="margin-right:auto" @click="deleteSubtask">Eliminar</button>
          <button @click="close">Cancelar</button>
          <button class="primary" @click="save">Aplicar</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { ref, reactive, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import RichTextEditor from './RichTextEditor.vue'
import { useNotification } from '@/shared/composables/useNotification'
import { uid } from '@/shared/utils/uid'
import { dmyToISO } from '@/shared/utils/dates'
import { Spanish } from 'flatpickr/dist/l10n/es.js'
import flatpickr from 'flatpickr'

const props = defineProps({ open: Boolean })
const emit = defineEmits(['close', 'save', 'delete'])
const { notify } = useNotification()

const editorEl = ref(null)
const dueDateEl = ref(null)
const editingSubId = ref(null)
let fpDue = null

const form = reactive({ title: '', due: '', done: false })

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

watch(() => props.open, val => { if (!val) editingSubId.value = null })

function openForNew() {
  editingSubId.value = null
  form.title = ''
  form.due = ''
  form.done = false
  fpDue?.clear()
  nextTick(() => editorEl.value?.setContent(''))
}

function openForEdit(sub) {
  editingSubId.value = sub.id
  form.title = sub.title || ''
  form.due = sub.due || ''
  form.done = !!sub.done
  if (sub.due) fpDue?.setDate(sub.due, false)
  else fpDue?.clear()
  nextTick(() => editorEl.value?.setContent(sub.notes || ''))
}

function close() { emit('close') }

function save() {
  if (!form.title.trim()) { notify('El título de la subtarea es obligatorio', 'warning'); return }
  emit('save', {
    id: editingSubId.value || uid(),
    title: form.title.trim(),
    notes: editorEl.value?.getContent() || '',
    due: form.due || null,
    done: form.done
  })
  close()
}

function deleteSubtask() {
  if (!editingSubId.value) return
  if (!confirm('¿Eliminar esta subtarea?')) return
  emit('delete', editingSubId.value)
  close()
}

defineExpose({ openForNew, openForEdit })
</script>
