<template>
  <header>
    <h1>📋 Planificador Kanban</h1>
    <div class="toolbar">
      <input
        v-model="store.filters.search"
        type="text"
        class="search"
        placeholder="🔍 Buscar en archivadas..."
      >

      <div class="filters-wrap" ref="filtersWrapEl">
        <button class="filters-toggle" @click.stop="filtersOpen = !filtersOpen">
          ⚙ Filtros
          <span :class="['filters-badge', store.hasActiveFilters && 'show']">●</span>
          ▾
        </button>
        <div :class="['filters-panel', filtersOpen && 'show']" @click.stop>
          <select v-model="store.filters.priority">
            <option value="">Toda prioridad</option>
            <option value="high">🔴 Alta</option>
            <option value="med">🟡 Media</option>
            <option value="low">🟢 Baja</option>
          </select>
          <select v-model="store.filters.tag">
            <option value="">Todas las etiquetas</option>
            <option v-for="tag in allTags" :key="tag" :value="tag">{{ tag }}</option>
          </select>
          <div class="date-range-filter">
            <input
              ref="filterFromEl"
              type="text"
              class="filter-date"
              placeholder="📅 Desde"
              readonly
            >
            <span class="date-range-sep">→</span>
            <input
              ref="filterToEl"
              type="text"
              class="filter-date"
              placeholder="📅 Hasta"
              readonly
            >
            <button class="clear-dates-btn" title="Limpiar fechas" @click="clearDates">✕</button>
          </div>
        </div>
      </div>

      <button @click="exportData">⬇ Exportar</button>
      <button @click="triggerImport">⬆ Importar</button>
      <input ref="importFileEl" type="file" accept=".json" style="display:none" @change="importFile">
      <button @click="store.toggleTheme">🌓</button>
    </div>
  </header>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useTasksStore } from '@/modules/tasks/store/useTasks'
import { useNotification } from '@/shared/composables/useNotification'
import { todayISO } from '@/shared/utils/dates'
import flatpickr from 'flatpickr'
import { Spanish } from 'flatpickr/dist/l10n/es.js'

const store = useTasksStore()
const { notify } = useNotification()

const filtersOpen = ref(false)
const filterFromEl = ref(null)
const filterToEl = ref(null)
const importFileEl = ref(null)
const filtersWrapEl = ref(null)

const allTags = computed(() => store.getAllTags())

let fpFrom = null
let fpTo = null

onMounted(() => {
  const opts = {
    dateFormat: 'Y-m-d',
    locale: Spanish,
    allowInput: false,
    disableMobile: false,
    onChange: () => {}
  }
  fpFrom = flatpickr(filterFromEl.value, {
    ...opts,
    onChange: ([date]) => { store.filters.from = date ? date.toISOString().slice(0, 10) : '' }
  })
  fpTo = flatpickr(filterToEl.value, {
    ...opts,
    onChange: ([date]) => { store.filters.to = date ? date.toISOString().slice(0, 10) : '' }
  })
  document.addEventListener('click', closeFiltersOnOutside)
})

onBeforeUnmount(() => {
  fpFrom?.destroy()
  fpTo?.destroy()
  document.removeEventListener('click', closeFiltersOnOutside)
})

function closeFiltersOnOutside(e) {
  if (filtersWrapEl.value && !filtersWrapEl.value.contains(e.target)) {
    filtersOpen.value = false
  }
}

function clearDates() {
  fpFrom?.clear()
  fpTo?.clear()
  store.filters.from = ''
  store.filters.to = ''
}

function exportData() {
  const data = store.exportData()
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `planificador-backup-${todayISO()}.json`
  a.click()
  URL.revokeObjectURL(url)
  notify('Backup descargado', 'success')
}

function triggerImport() {
  importFileEl.value.click()
}

function importFile(e) {
  const file = e.target.files[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = ev => {
    try {
      const data = JSON.parse(ev.target.result)
      if (!Array.isArray(data.tasks)) throw new Error('Formato inválido')
      if (confirm(`¿Reemplazar los datos actuales? Se importarán ${data.tasks.length} tareas.`)) {
        store.importData(data)
        notify('Datos importados', 'success')
      }
    } catch (err) {
      notify('Error: ' + err.message, 'danger')
    }
  }
  reader.readAsText(file)
  e.target.value = ''
}
</script>
