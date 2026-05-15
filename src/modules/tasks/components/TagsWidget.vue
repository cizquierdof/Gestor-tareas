<template>
  <div>
    <div class="tags-widget" ref="widgetEl" @click="inputEl?.focus()">
      <div class="tags-chips">
        <span v-for="tag in modelValue" :key="tag" class="tags-chip">
          <span>{{ tag }}</span>
          <button class="chip-remove" type="button" title="Quitar" @click.stop="removeTag(tag)">×</button>
        </span>
      </div>
      <input
        ref="inputEl"
        v-model="inputVal"
        class="tags-input"
        placeholder="Buscar o añadir..."
        autocomplete="off"
        @input="onInput"
        @keydown="onKeydown"
        @blur="onBlur"
      >
    </div>

    <Teleport to="body">
      <div v-if="dropItems.length" ref="dropEl" class="tags-dropdown show" :style="dropStyle">
        <div
          v-for="(item, i) in dropItems"
          :key="item.value"
          :class="['tags-dropdown-item', item.isNew && 'is-new', kbdIdx === i && 'kbd-active']"
          @mousedown.prevent="selectItem(item)"
          v-html="item.html"
        ></div>
      </div>
    </Teleport>

    <div class="tags-cloud" v-if="allExistingTags.length">
      <span
        v-for="tag in allExistingTags"
        :key="tag"
        :class="['tag-cloud-item', modelValue.includes(tag) && 'selected']"
        @click="toggleTag(tag)"
      >{{ tag }}</span>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, nextTick } from 'vue'
import { useTasksStore } from '@/modules/tasks/store/useTasks'
import { escapeHtml } from '@/shared/utils/html'

const props = defineProps({ modelValue: { type: Array, default: () => [] } })
const emit = defineEmits(['update:modelValue'])

const store = useTasksStore()
const inputEl = ref(null)
const widgetEl = ref(null)
const dropEl = ref(null)
const inputVal = ref('')
const kbdIdx = ref(-1)
const dropStyle = ref({})

const allExistingTags = computed(() => store.getAllTags())

const dropItems = computed(() => {
  const val = inputVal.value.trim()
  if (!val) return []
  const all = allExistingTags.value
  const lower = val.toLowerCase()
  const matches = all
    .filter(t => t.toLowerCase().includes(lower) && !props.modelValue.includes(t))
    .map(tag => {
      const idx = tag.toLowerCase().indexOf(lower)
      return {
        value: tag,
        isNew: false,
        html: escapeHtml(tag.slice(0, idx)) +
          `<strong>${escapeHtml(tag.slice(idx, idx + val.length))}</strong>` +
          escapeHtml(tag.slice(idx + val.length))
      }
    })
  const exactMatch = all.some(t => t.toLowerCase() === lower)
  const resolved = resolveTag(val)
  if (!exactMatch && resolved && !props.modelValue.includes(resolved)) {
    matches.push({ value: val, isNew: true, html: `+ Crear "${escapeHtml(resolved)}"` })
  }
  return matches
})

function resolveTag(raw) {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const match = allExistingTags.value.find(t => t.toLowerCase() === trimmed.toLowerCase())
  return match || (trimmed.charAt(0).toUpperCase() + trimmed.slice(1))
}

function addTag(raw) {
  const tag = resolveTag(raw)
  if (tag && !props.modelValue.includes(tag)) {
    emit('update:modelValue', [...props.modelValue, tag])
  }
}

function removeTag(tag) {
  emit('update:modelValue', props.modelValue.filter(t => t !== tag))
}

function toggleTag(tag) {
  if (props.modelValue.includes(tag)) {
    emit('update:modelValue', props.modelValue.filter(t => t !== tag))
  } else {
    emit('update:modelValue', [...props.modelValue, tag])
  }
}

function selectItem(item) {
  addTag(item.value)
  inputVal.value = ''
  kbdIdx.value = -1
}

async function onInput() {
  kbdIdx.value = -1
  if (dropItems.value.length && widgetEl.value) {
    await nextTick()
    const r = widgetEl.value.getBoundingClientRect()
    dropStyle.value = {
      position: 'fixed',
      top: (r.bottom + 4) + 'px',
      left: r.left + 'px',
      width: r.width + 'px'
    }
  }
}

function onKeydown(e) {
  const items = dropItems.value
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    kbdIdx.value = Math.min(kbdIdx.value + 1, items.length - 1)
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    kbdIdx.value = Math.max(kbdIdx.value - 1, 0)
  } else if (e.key === 'Enter' || e.key === ',') {
    e.preventDefault()
    if (kbdIdx.value >= 0 && items[kbdIdx.value]) {
      selectItem(items[kbdIdx.value])
    } else if (inputVal.value.trim()) {
      addTag(inputVal.value)
      inputVal.value = ''
      kbdIdx.value = -1
    }
  } else if (e.key === 'Tab' && items.length) {
    e.preventDefault()
    const target = kbdIdx.value >= 0 ? items[kbdIdx.value] : items[0]
    if (target) selectItem(target)
  } else if (e.key === 'Escape') {
    inputVal.value = ''
    kbdIdx.value = -1
  } else if (e.key === 'Backspace' && !inputVal.value && props.modelValue.length > 0) {
    emit('update:modelValue', props.modelValue.slice(0, -1))
  }
}

function onBlur() {
  setTimeout(() => {
    if (inputVal.value.trim()) {
      addTag(inputVal.value)
      inputVal.value = ''
    }
    kbdIdx.value = -1
  }, 150)
}
</script>
