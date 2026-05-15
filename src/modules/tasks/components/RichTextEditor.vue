<template>
  <div class="rt-wrapper">
    <div class="rt-toolbar" ref="toolbarEl">
      <select @change="formatBlock" title="Estilo de bloque">
        <option value="P">Párrafo</option>
        <option value="H1">Título 1</option>
        <option value="H2">Título 2</option>
        <option value="H3">Título 3</option>
        <option value="BLOCKQUOTE">Cita</option>
        <option value="PRE">Código</option>
      </select>
      <span class="sep"></span>
      <button type="button" @mousedown.prevent @click="exec('bold')" :class="{ active: states.bold }" title="Negrita (Ctrl+B)"><b>B</b></button>
      <button type="button" @mousedown.prevent @click="exec('italic')" :class="{ active: states.italic }" title="Cursiva (Ctrl+I)"><i>I</i></button>
      <button type="button" @mousedown.prevent @click="exec('underline')" :class="{ active: states.underline }" title="Subrayado (Ctrl+U)"><u>U</u></button>
      <button type="button" @mousedown.prevent @click="exec('strikeThrough')" :class="{ active: states.strikeThrough }" title="Tachado"><s>S</s></button>
      <button type="button" @mousedown.prevent @click="insertInlineCode" title="Código en línea">&lt;/&gt;</button>
      <span class="sep"></span>
      <button type="button" @mousedown.prevent @click="exec('insertUnorderedList')" title="Lista">•</button>
      <button type="button" @mousedown.prevent @click="exec('insertOrderedList')" title="Lista numerada">1.</button>
      <button type="button" @mousedown.prevent @click="insertTask" title="Tarea (checklist)">☐</button>
      <span class="sep"></span>
      <button type="button" @mousedown.prevent @click="insertLink" title="Insertar enlace">🔗</button>
      <button type="button" @mousedown.prevent @click="exec('insertHorizontalRule')" title="Separador">―</button>
      <span class="sep"></span>
      <input type="color" @input="setColor" title="Color de texto" value="#58a6ff">
      <button type="button" @mousedown.prevent @click="setHighlight" title="Resaltar">🖍</button>
      <span class="sep"></span>
      <button type="button" @mousedown.prevent @click="exec('removeFormat')" title="Limpiar formato">⌫</button>
    </div>
    <div
      ref="editorEl"
      class="rt-editor"
      contenteditable="true"
      :data-placeholder="placeholder"
      @keyup="updateStates"
      @mouseup="updateStates"
      @paste.prevent="handlePaste"
      @click="handleClick"
    ></div>
  </div>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { escapeHtml } from '@/shared/utils/html'

defineProps({ placeholder: { type: String, default: 'Detalles, contexto, enlaces...' } })

const editorEl = ref(null)
const toolbarEl = ref(null)

const states = reactive({ bold: false, italic: false, underline: false, strikeThrough: false })

function focus() { editorEl.value?.focus() }

function exec(cmd, value = null) {
  focus()
  document.execCommand(cmd, false, value)
  updateStates()
}

function formatBlock(e) {
  focus()
  document.execCommand('formatBlock', false, e.target.value)
  e.target.value = 'P'
}

function insertInlineCode() {
  const sel = window.getSelection()
  const text = sel ? sel.toString() : ''
  focus()
  document.execCommand('insertHTML', false, text
    ? `<code>${escapeHtml(text)}</code>`
    : '<code>código</code>')
}

function insertTask() {
  focus()
  document.execCommand('insertHTML', false, '<div>☐ </div>')
}

function insertLink() {
  const sel = window.getSelection()
  const hasSelection = sel && sel.toString().length > 0
  const url = prompt('URL del enlace:', 'https://')
  if (!url) return
  focus()
  if (hasSelection) {
    document.execCommand('createLink', false, url)
  } else {
    document.execCommand('insertHTML', false, `<a href="${escapeHtml(url)}" target="_blank">${escapeHtml(url)}</a>`)
  }
}

function setColor(e) {
  focus()
  document.execCommand('foreColor', false, e.target.value)
}

function setHighlight() {
  focus()
  document.execCommand('hiliteColor', false, '#fff59d')
}

function updateStates() {
  ;['bold', 'italic', 'underline', 'strikeThrough'].forEach(cmd => {
    states[cmd] = document.queryCommandState(cmd)
  })
}

function handlePaste(e) {
  e.preventDefault()
  const text = (e.clipboardData || window.clipboardData).getData('text/plain')
  document.execCommand('insertText', false, text)
}

function handleClick(e) {
  if (!(e.ctrlKey || e.metaKey)) return
  const range = document.caretRangeFromPoint ? document.caretRangeFromPoint(e.clientX, e.clientY) : null
  if (!range) return
  const node = range.startContainer
  if (node.nodeType !== 3) return
  const txt = node.nodeValue
  const idx = range.startOffset
  const pos = Math.max(txt.lastIndexOf('☐', idx), txt.lastIndexOf('☑', idx))
  if (pos < 0) return
  node.nodeValue = txt.slice(0, pos) + (txt[pos] === '☐' ? '☑' : '☐') + txt.slice(pos + 1)
}

function setContent(html) {
  if (editorEl.value) editorEl.value.innerHTML = html || ''
}

function getContent() {
  if (!editorEl.value) return ''
  const plain = (editorEl.value.innerText || editorEl.value.textContent || '').trim()
  return plain ? editorEl.value.innerHTML : ''
}

defineExpose({ setContent, getContent, focus })
</script>
