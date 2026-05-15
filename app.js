const COLUMNS = [
  { id: 'todo',     title: '📥 Por hacer' },
  { id: 'doing',    title: '⚡ En curso'  },
  { id: 'done',     title: '✅ Hecho'     },
  { id: 'archived', title: '📦 Archivadas' }
];
const STORAGE_KEY = 'planificador_kanban_v1';

let state = loadState();
let editingId = null;
let fpTaskDue, fpSubDue;

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch(e) {}
  return { tasks: [], theme: 'dark', notifiedToday: [] };
}
function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2,7); }

function todayISO() {
  const d = new Date();
  return d.toISOString().slice(0,10);
}

function dmyToISO(str) {
  if (!str || !str.includes('/')) return str || '';
  const [d, m, y] = str.split('/');
  return (d && m && y) ? `${y}-${m.padStart(2,'0')}-${d.padStart(2,'0')}` : '';
}

function daysBetween(dateStr) {
  if (!dateStr) return null;
  const today = new Date(todayISO());
  const due = new Date(dateStr);
  return Math.round((due - today) / 86400000);
}

function dueClass(dateStr, status) {
  if (!dateStr || status === 'done') return '';
  const d = daysBetween(dateStr);
  if (d < 0) return 'overdue';
  if (d <= 2) return 'soon';
  return '';
}

function dueLabel(dateStr) {
  if (!dateStr) return '';
  const d = daysBetween(dateStr);
  if (d === 0) return 'Hoy';
  if (d === 1) return 'Mañana';
  if (d === -1) return 'Ayer';
  if (d < 0) return `${Math.abs(d)}d atraso`;
  if (d <= 7) return `en ${d}d`;
  return new Date(dateStr).toLocaleDateString('es-ES', {day:'2-digit', month:'short'});
}

function applyTheme() {
  document.body.classList.toggle('light', state.theme === 'light');
}

function notify(msg, type='') {
  const el = document.getElementById('notif');
  el.textContent = msg;
  el.className = 'notif show ' + type;
  setTimeout(() => { el.classList.remove('show'); }, 3500);
}

function getActiveFiltered() {
  const fp  = document.getElementById('filterPriority').value;
  const ft  = document.getElementById('filterTag').value;
  const fd  = document.getElementById('filterFrom').value;
  const fdt = document.getElementById('filterTo').value;
  return state.tasks.filter(t => {
    if (t.archived) return false;
    if (fp && t.priority !== fp) return false;
    if (ft && !(t.tags || []).includes(ft)) return false;
    if (fd  && t.due && t.due < fd)  return false;
    if (fdt && t.due && t.due > fdt) return false;
    return true;
  });
}

function getArchivedFiltered() {
  const q = document.getElementById('search').value.toLowerCase().trim();
  return state.tasks.filter(t => {
    if (!t.archived) return false;
    if (q) {
      const hay = (t.title + ' ' + stripHtml(t.notes||'') + ' ' + (t.tags||[]).join(' ')).toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function updateFiltersBadge() {
  const active = document.getElementById('filterPriority').value ||
                 document.getElementById('filterTag').value ||
                 document.getElementById('filterFrom').value ||
                 document.getElementById('filterTo').value;
  document.getElementById('filtersBadge').classList.toggle('show', !!active);
}

function refreshTagFilter() {
  const sel = document.getElementById('filterTag');
  const cur = sel.value;
  const tags = new Set();
  state.tasks.forEach(t => (t.tags||[]).forEach(tag => tag && tags.add(tag)));
  sel.innerHTML = '<option value="">Todas las etiquetas</option>' +
    [...tags].sort().map(t => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join('');
  sel.value = cur;
}

function escapeHtml(s) {
  return String(s||'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function stripHtml(html) {
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  return tmp.textContent || tmp.innerText || '';
}

function render() {
  refreshTagFilter();
  updateFiltersBadge();
  const board = document.getElementById('board');

  const sortFn = (a, b) => {
    const pri = { high: 0, med: 1, low: 2 };
    if (a.priority !== b.priority) return pri[a.priority] - pri[b.priority];
    if (a.due && b.due) return a.due.localeCompare(b.due);
    if (a.due) return -1;
    if (b.due) return 1;
    return (b.createdAt||'').localeCompare(a.createdAt||'');
  };
  const sortedActive   = [...getActiveFiltered()].sort(sortFn);
  const sortedArchived = [...getArchivedFiltered()].sort((a, b) =>
    (b.completedAt||b.createdAt||'').localeCompare(a.completedAt||a.createdAt||'')
  );

  board.innerHTML = COLUMNS.map(col => {
    const isArchived = col.id === 'archived';
    const colTasks = isArchived
      ? sortedArchived
      : sortedActive.filter(t => t.status === col.id);
    return `
      <div class="column" data-col="${col.id}">
        <div class="column-header">
          <span>${col.title}</span>
          <span class="count">${colTasks.length}</span>
        </div>
        <div class="column-body" data-col="${col.id}">
          ${colTasks.map(renderCard).join('')}
        </div>
        ${isArchived ? '' : `<button class="add-task-btn" data-col="${col.id}">+ Añadir tarea</button>`}
      </div>
    `;
  }).join('');

  // Stats
  const total     = state.tasks.length;
  const active    = state.tasks.filter(t => !t.archived && t.status !== 'done').length;
  const completed = state.tasks.filter(t =>  t.archived || t.status === 'done').length;
  document.getElementById('stats').textContent = `${active} activas · ${completed} completadas · ${total} total`;

  attachBoardEvents();
}

function computeNextDue(dueDateISO, period, customDays) {
  const base = new Date((dueDateISO || todayISO()) + 'T00:00:00Z');
  if (period === 'daily')        base.setUTCDate(base.getUTCDate() + 1);
  else if (period === 'weekly')  base.setUTCDate(base.getUTCDate() + 7);
  else if (period === 'monthly') base.setUTCMonth(base.getUTCMonth() + 1);
  else if (period === 'custom')  base.setUTCDate(base.getUTCDate() + (parseInt(customDays) || 7));
  return base.toISOString().slice(0, 10);
}

function formatDateForTitle(isoDate) {
  if (!isoDate) return '';
  return new Date(isoDate + 'T00:00:00').toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
}

function renewRecurringTask(t, baseTitle) {
  const dateLabel = formatDateForTitle(t.due || todayISO());
  t.title = `${baseTitle} (${dateLabel})`;
  t.archived = true;
  if (!t.completedAt) t.completedAt = new Date().toISOString();
  const newDue = computeNextDue(t.due, t.recurringPeriod, t.recurringDays);
  const newTask = {
    id: uid(),
    title: baseTitle,
    notes: t.notes,
    priority: t.priority,
    due: newDue,
    status: 'doing',
    tags: [...(t.tags || [])],
    subtasks: (t.subtasks || []).map(s => ({ ...s, done: false, id: uid() })),
    createdAt: new Date().toISOString(),
    completedAt: null,
    archived: false,
    recurring: true,
    recurringPeriod: t.recurringPeriod,
    recurringDays: t.recurringDays
  };
  state.tasks.push(newTask);
  notify('🔁 Renovada · próximo vencimiento: ' + dueLabel(newDue), 'success');
}

function updateRecurringUI() {
  const checked = document.getElementById('taskRecurring').checked;
  const period  = document.getElementById('recurringPeriod').value;
  document.getElementById('recurringOptions').classList.toggle('show', checked);
  document.getElementById('recurringDays').classList.toggle('show', checked && period === 'custom');
}

function renderCard(t) {
  const subDone  = (t.subtasks||[]).filter(s => s.done).length;
  const subTotal = (t.subtasks||[]).length;
  const dCls = dueClass(t.due, t.status);
  const tags = (t.tags||[]).filter(Boolean).slice(0,3).map(tg => `<span class="tag">${escapeHtml(tg)}</span>`).join('');
  const dateChip = t.archived && t.completedAt
    ? `<span class="due">✓ ${new Date(t.completedAt).toLocaleDateString('es-ES',{day:'2-digit',month:'short',year:'numeric'})}</span>`
    : (t.due ? `<span class="due ${dCls}">📅 ${dueLabel(t.due)}</span>` : '');
  const doneLabel = t.status === 'done' ? '📦' : '✓';
  const doneTip   = t.status === 'done' ? 'Archivar' : 'Marcar como hecha';
  return `
    <div class="card${t.archived ? ' archived' : ''}" draggable="true" data-id="${t.id}" data-priority="${t.priority||'med'}">
      <div class="card-top">
        <div class="card-title">${escapeHtml(t.title)}</div>
        ${!t.archived ? `<button class="card-done-btn" data-done="${t.id}" title="${doneTip}">${doneLabel}</button>` : ''}
      </div>
      <div class="card-meta">
        ${tags}
        ${dateChip}
        ${t.notes ? '<span class="due">📝</span>' : ''}
        ${t.recurring && !t.archived ? '<span class="due" title="Tarea periódica">🔁</span>' : ''}
      </div>
      ${subTotal ? `
        <div class="subtask-count">${subDone}/${subTotal} subtareas</div>
        <div class="progress-bar"><div class="progress-fill" style="width:${subTotal?subDone/subTotal*100:0}%"></div></div>
      ` : ''}
    </div>
  `;
}

function markDone(id) {
  const t = state.tasks.find(x => x.id === id);
  if (!t || t.archived) return;
  const baseTitle = t.title;
  if (t.status !== 'done') {
    t.status = 'done';
    t.completedAt = new Date().toISOString();
    if (t.recurring) {
      renewRecurringTask(t, baseTitle);
    } else {
      notify('Tarea completada', 'success');
    }
  } else {
    t.archived = true;
    if (!t.completedAt) t.completedAt = new Date().toISOString();
    if (t.recurring) {
      renewRecurringTask(t, baseTitle);
    } else {
      notify('Tarea archivada', 'success');
    }
  }
  saveState();
  render();
}

function attachBoardEvents() {
  document.querySelectorAll('.card-done-btn').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      markDone(btn.dataset.done);
    });
  });
  document.querySelectorAll('.card').forEach(card => {
    card.addEventListener('click', () => openModal(card.dataset.id));
    card.addEventListener('dragstart', e => {
      card.classList.add('dragging');
      e.dataTransfer.setData('text/plain', card.dataset.id);
    });
    card.addEventListener('dragend', () => card.classList.remove('dragging'));
  });
  document.querySelectorAll('.column-body').forEach(body => {
    body.addEventListener('dragover', e => {
      e.preventDefault();
      body.classList.add('drag-over');
    });
    body.addEventListener('dragleave', () => body.classList.remove('drag-over'));
    body.addEventListener('drop', e => {
      e.preventDefault();
      body.classList.remove('drag-over');
      const id     = e.dataTransfer.getData('text/plain');
      const newCol = body.dataset.col;
      const t = state.tasks.find(x => x.id === id);
      if (!t) return;
      const wasArchived = t.archived;
      const wasStatus   = t.status;
      const wasDone     = t.status === 'done';
      let didRenew = false;
      if (newCol === 'archived') {
        t.archived = true;
        t.status   = 'done';
        if (!t.completedAt) {
          const baseTitle = t.title;
          t.completedAt = new Date().toISOString();
          if (t.recurring) { renewRecurringTask(t, baseTitle); didRenew = true; }
        }
      } else {
        t.archived = false;
        t.status   = newCol;
        if (newCol === 'done' && !wasDone) {
          const baseTitle = t.title;
          t.completedAt = new Date().toISOString();
          if (t.recurring) { renewRecurringTask(t, baseTitle); didRenew = true; }
        }
        if (newCol !== 'done') t.completedAt = null;
      }
      if (wasArchived !== t.archived || wasStatus !== t.status || didRenew) {
        saveState();
        render();
      }
    });
  });
  document.querySelectorAll('.add-task-btn').forEach(btn => {
    btn.addEventListener('click', () => openModal(null, btn.dataset.col));
  });
}

// Modal
function openModal(id, defaultStatus='todo') {
  editingId = id;
  const t = id ? state.tasks.find(x => x.id === id) : null;
  document.getElementById('modalTitle').textContent = t ? 'Editar tarea' : 'Nueva tarea';
  document.getElementById('taskTitle').value = t ? t.title : '';
  document.getElementById('taskNotes').innerHTML = t ? (t.notes||'') : '';
  document.getElementById('taskPriority').value = t ? (t.priority||'med') : 'med';
  fpTaskDue.setDate(t && t.due ? new Date(t.due + 'T00:00:00') : '', false);
  document.getElementById('taskStatus').value = t ? t.status : defaultStatus;
  workingTags = t ? [...(t.tags || [])] : [];
  renderTagsWidget();
  renderTagsCloud();
  document.getElementById('deleteTaskBtn').style.display = t ? 'inline-block' : 'none';
  renderSubtasks(t ? (t.subtasks||[]) : []);
  document.getElementById('taskRecurring').checked = t ? !!t.recurring : false;
  document.getElementById('recurringPeriod').value = (t && t.recurringPeriod) || 'weekly';
  document.getElementById('recurringDays').value   = (t && t.recurringDays)   || 7;
  updateRecurringUI();
  document.getElementById('modal').classList.add('active');
  setTimeout(() => document.getElementById('taskTitle').focus(), 50);
}
function closeModal() {
  document.getElementById('modal').classList.remove('active');
  editingId = null;
  hideTagsDrop();
}
// Working buffer of subtasks while the main modal is open.
// Each subtask: { id, title, notes (HTML), due, done }
let workingSubtasks = [];

// Tags widget ---------------------------------------------------------------
let workingTags = [];

function getAllExistingTags() {
  const set = new Set();
  state.tasks.forEach(t => (t.tags || []).forEach(g => g && set.add(g)));
  return [...set].sort();
}

function resolveTag(raw) {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const match = getAllExistingTags().find(t => t.toLowerCase() === trimmed.toLowerCase());
  return match || (trimmed.charAt(0).toUpperCase() + trimmed.slice(1));
}

function renderTagsWidget() {
  const chips = document.getElementById('tagsChips');
  chips.innerHTML = '';
  workingTags.forEach(tag => {
    const chip = document.createElement('span');
    chip.className = 'tags-chip';
    chip.innerHTML = `<span>${escapeHtml(tag)}</span><button class="chip-remove" type="button" title="Quitar">×</button>`;
    chip.querySelector('.chip-remove').addEventListener('click', e => {
      e.stopPropagation();
      workingTags = workingTags.filter(t => t !== tag);
      renderTagsWidget();
      renderTagsCloud();
    });
    chips.appendChild(chip);
  });
}

function renderTagsCloud() {
  const cloud = document.getElementById('tagsCloud');
  const all = getAllExistingTags();
  if (!all.length) { cloud.innerHTML = ''; return; }
  cloud.innerHTML = all.map(t => {
    const sel = workingTags.includes(t);
    return `<span class="tag-cloud-item${sel ? ' selected' : ''}" data-tag="${escapeHtml(t)}">${escapeHtml(t)}</span>`;
  }).join('');
  cloud.querySelectorAll('.tag-cloud-item').forEach(el => {
    el.addEventListener('click', () => {
      const tag = el.dataset.tag;
      workingTags = workingTags.includes(tag)
        ? workingTags.filter(t => t !== tag)
        : [...workingTags, tag];
      renderTagsWidget();
      renderTagsCloud();
    });
  });
}

function addWorkingTag(raw) {
  const tag = resolveTag(raw);
  if (tag && !workingTags.includes(tag)) {
    workingTags.push(tag);
    renderTagsWidget();
    renderTagsCloud();
  }
}

// Dropdown appended to body to avoid modal overflow clipping
const tagsDropEl = document.createElement('div');
tagsDropEl.className = 'tags-dropdown';
document.body.appendChild(tagsDropEl);
let tagsDropKbdIdx = -1;

function showTagsDrop(inputEl) {
  const val = inputEl.value.trim();
  if (!val) { hideTagsDrop(); return; }
  const all = getAllExistingTags();
  const matches = all.filter(t => t.toLowerCase().includes(val.toLowerCase()) && !workingTags.includes(t));
  const exactMatch = all.some(t => t.toLowerCase() === val.toLowerCase());
  tagsDropEl.innerHTML = '';
  tagsDropKbdIdx = -1;
  matches.forEach(tag => {
    const item = document.createElement('div');
    item.className = 'tags-dropdown-item';
    const idx = tag.toLowerCase().indexOf(val.toLowerCase());
    item.innerHTML = escapeHtml(tag.slice(0, idx)) +
      `<strong>${escapeHtml(tag.slice(idx, idx + val.length))}</strong>` +
      escapeHtml(tag.slice(idx + val.length));
    item.addEventListener('mousedown', e => { e.preventDefault(); addWorkingTag(tag); inputEl.value = ''; hideTagsDrop(); });
    tagsDropEl.appendChild(item);
  });
  const newLabel = resolveTag(val);
  if (!exactMatch && newLabel && !workingTags.includes(newLabel)) {
    const item = document.createElement('div');
    item.className = 'tags-dropdown-item is-new';
    item.textContent = `+ Crear "${newLabel}"`;
    item.addEventListener('mousedown', e => { e.preventDefault(); addWorkingTag(val); inputEl.value = ''; hideTagsDrop(); });
    tagsDropEl.appendChild(item);
  }
  if (!tagsDropEl.children.length) { hideTagsDrop(); return; }
  const r = document.getElementById('tagsWidget').getBoundingClientRect();
  tagsDropEl.style.top    = (r.bottom + 4) + 'px';
  tagsDropEl.style.left   = r.left + 'px';
  tagsDropEl.style.width  = r.width + 'px';
  tagsDropEl.classList.add('show');
}

function hideTagsDrop() {
  tagsDropEl.classList.remove('show');
  tagsDropEl.innerHTML = '';
  tagsDropKbdIdx = -1;
}

function initTagsWidget() {
  const input = document.getElementById('taskTagsInput');
  input.addEventListener('input', () => showTagsDrop(input));
  input.addEventListener('keydown', e => {
    const items = tagsDropEl.querySelectorAll('.tags-dropdown-item');
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      tagsDropKbdIdx = Math.min(tagsDropKbdIdx + 1, items.length - 1);
      items.forEach((el, i) => el.classList.toggle('kbd-active', i === tagsDropKbdIdx));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      tagsDropKbdIdx = Math.max(tagsDropKbdIdx - 1, 0);
      items.forEach((el, i) => el.classList.toggle('kbd-active', i === tagsDropKbdIdx));
    } else if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      if (tagsDropKbdIdx >= 0 && items[tagsDropKbdIdx]) {
        items[tagsDropKbdIdx].dispatchEvent(new MouseEvent('mousedown'));
      } else if (input.value.trim()) {
        addWorkingTag(input.value);
        input.value = '';
        hideTagsDrop();
      }
    } else if (e.key === 'Tab' && tagsDropEl.classList.contains('show')) {
      e.preventDefault();
      const target = tagsDropKbdIdx >= 0 ? items[tagsDropKbdIdx] : items[0];
      if (target) target.dispatchEvent(new MouseEvent('mousedown'));
    } else if (e.key === 'Escape') {
      hideTagsDrop();
    } else if (e.key === 'Backspace' && !input.value && workingTags.length > 0) {
      workingTags.pop();
      renderTagsWidget();
      renderTagsCloud();
    }
  });
  input.addEventListener('blur', () => {
    setTimeout(() => {
      if (input.value.trim()) { addWorkingTag(input.value); input.value = ''; }
      hideTagsDrop();
    }, 150);
  });
  document.getElementById('tagsWidget').addEventListener('click', () => input.focus());
}

function migrateSubtask(s) {
  // Backward-compatible: old format was { text, done }
  if (!s) return null;
  return {
    id: s.id || uid(),
    title: s.title || s.text || '',
    notes: s.notes || '',
    due: s.due || null,
    done: !!s.done
  };
}

function renderSubtasks(subs) {
  workingSubtasks = (subs || []).map(migrateSubtask).filter(Boolean);
  redrawSubtasks();
}

function redrawSubtasks() {
  const list = document.getElementById('subtaskList');
  list.innerHTML = '';
  workingSubtasks.forEach(s => list.appendChild(buildSubtaskRow(s)));
}

function buildSubtaskRow(s) {
  const row = document.createElement('div');
  row.className = 'subtask-item' + (s.done ? ' done' : '');
  row.dataset.id = s.id;
  const dCls = dueClass(s.due, s.done ? 'done' : 'todo');
  row.innerHTML = `
    <input type="checkbox" ${s.done?'checked':''} title="Marcar como completada">
    <span class="title" title="Clic para editar">${escapeHtml(s.title) || '<em style="color:var(--text-dim)">Sin título</em>'}</span>
    ${s.notes ? '<span class="has-notes" title="Tiene anotaciones">📝</span>' : ''}
    ${s.due ? `<span class="due-chip ${dCls}">📅 ${dueLabel(s.due)}</span>` : ''}
    <button class="icon-btn" data-act="edit" title="Editar">✏</button>
    <button class="icon-btn" data-act="del" title="Eliminar">×</button>
  `;
  row.querySelector('input[type=checkbox]').addEventListener('change', e => {
    s.done = e.target.checked;
    row.classList.toggle('done', s.done);
  });
  row.querySelector('.title').addEventListener('click', () => openSubtaskModal(s.id));
  row.querySelector('[data-act=edit]').addEventListener('click', () => openSubtaskModal(s.id));
  row.querySelector('[data-act=del]').addEventListener('click', () => {
    if (!confirm('¿Eliminar esta subtarea?')) return;
    workingSubtasks = workingSubtasks.filter(x => x.id !== s.id);
    redrawSubtasks();
  });
  return row;
}

function readSubtasks() {
  // Return only subtasks that have a title.
  return workingSubtasks.filter(s => (s.title || '').trim()).map(s => ({
    id: s.id,
    title: s.title.trim(),
    notes: s.notes || '',
    due: s.due || null,
    done: !!s.done
  }));
}

// Subtask sub-modal --------------------------------------------------------
let editingSubId = null;

function openSubtaskModal(subId) {
  let s;
  if (subId) {
    s = workingSubtasks.find(x => x.id === subId);
    if (!s) return;
    editingSubId = subId;
    document.getElementById('subtaskModalTitle').textContent = 'Editar subtarea';
    document.getElementById('deleteSubtaskBtn').style.display = 'inline-block';
  } else {
    s = { id: uid(), title: '', notes: '', due: null, done: false };
    editingSubId = null;
    document.getElementById('subtaskModalTitle').textContent = 'Nueva subtarea';
    document.getElementById('deleteSubtaskBtn').style.display = 'none';
  }
  document.getElementById('subTitle').value = s.title || '';
  document.getElementById('subNotes').innerHTML = s.notes || '';
  fpSubDue.setDate(s.due ? new Date(s.due + 'T00:00:00') : '', false);
  document.getElementById('subDone').value = s.done ? 'true' : 'false';
  document.getElementById('subtaskModal').classList.add('active');
  setTimeout(() => document.getElementById('subTitle').focus(), 50);
}

function closeSubtaskModal() {
  document.getElementById('subtaskModal').classList.remove('active');
  editingSubId = null;
}

function saveSubtaskModal() {
  const title = document.getElementById('subTitle').value.trim();
  if (!title) { notify('El título de la subtarea es obligatorio', 'warning'); return; }
  const notesEl = document.getElementById('subNotes');
  const notesPlain = (notesEl.innerText || notesEl.textContent || '').trim();
  const data = {
    title,
    notes: notesPlain ? notesEl.innerHTML : '',
    due: dmyToISO(document.getElementById('subDue').value) || null,
    done: document.getElementById('subDone').value === 'true'
  };
  if (editingSubId) {
    const s = workingSubtasks.find(x => x.id === editingSubId);
    Object.assign(s, data);
  } else {
    workingSubtasks.push({ id: uid(), ...data });
  }
  closeSubtaskModal();
  redrawSubtasks();
}

function deleteSubtaskFromModal() {
  if (!editingSubId) return;
  if (!confirm('¿Eliminar esta subtarea?')) return;
  workingSubtasks = workingSubtasks.filter(x => x.id !== editingSubId);
  closeSubtaskModal();
  redrawSubtasks();
}
function saveTask() {
  const title = document.getElementById('taskTitle').value.trim();
  if (!title) { notify('El título es obligatorio', 'warning'); return; }
  const notesEl = document.getElementById('taskNotes');
  // Strip if effectively empty (just whitespace / empty tags)
  const notesPlain = (notesEl.innerText || notesEl.textContent || '').trim();
  const notesHtml = notesPlain ? notesEl.innerHTML : '';
  const data = {
    title,
    notes: notesHtml,
    priority: document.getElementById('taskPriority').value,
    due: dmyToISO(document.getElementById('taskDue').value) || null,
    status: document.getElementById('taskStatus').value,
    tags: [...workingTags],
    subtasks: readSubtasks(),
    recurring: document.getElementById('taskRecurring').checked,
    recurringPeriod: document.getElementById('recurringPeriod').value || 'weekly',
    recurringDays: parseInt(document.getElementById('recurringDays').value) || 7
  };
  if (editingId) {
    const t = state.tasks.find(x => x.id === editingId);
    const wasDone = t.status === 'done';
    const baseTitle = data.title;
    Object.assign(t, data);
    if (data.status === 'done' && !wasDone) {
      t.completedAt = new Date().toISOString();
      if (t.recurring) {
        renewRecurringTask(t, baseTitle);
        saveState();
        closeModal();
        render();
        return;
      }
    }
    if (data.status !== 'done') { t.completedAt = null; t.archived = false; }
    notify('Tarea actualizada', 'success');
  } else {
    const newTask = {
      id: uid(),
      ...data,
      createdAt: new Date().toISOString(),
      completedAt: data.status === 'done' ? new Date().toISOString() : null,
      archived: false
    };
    state.tasks.push(newTask);
    notify('Tarea creada', 'success');
  }
  saveState();
  closeModal();
  render();
}
function deleteTask() {
  if (!editingId) return;
  if (!confirm('¿Eliminar esta tarea? Si está completada se conservará en el historial; si no, se borrará.')) return;
  const t = state.tasks.find(x => x.id === editingId);
  if (t.status === 'done' || t.completedAt) {
    t.archived = true;
    notify('Tarea archivada (sigue en historial)', 'success');
  } else {
    state.tasks = state.tasks.filter(x => x.id !== editingId);
    notify('Tarea eliminada', 'danger');
  }
  saveState();
  closeModal();
  render();
}

// Export / Import
function exportData() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `planificador-backup-${todayISO()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  notify('Backup descargado', 'success');
}
function importData(file) {
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const data = JSON.parse(e.target.result);
      if (!Array.isArray(data.tasks)) throw new Error('Formato inválido');
      if (confirm(`¿Reemplazar los datos actuales? Se importarán ${data.tasks.length} tareas.`)) {
        state = { ...state, ...data };
        saveState();
        render();
        notify('Datos importados', 'success');
      }
    } catch(err) { notify('Error: ' + err.message, 'danger'); }
  };
  reader.readAsText(file);
}

// Due date alerts
function checkDueAlerts() {
  const today = todayISO();
  const yesterday = state.notifiedToday && state.notifiedToday[0] === today ? state.notifiedToday[1] : [];
  const pending = state.tasks.filter(t => t.status !== 'done' && !t.archived && t.due);
  const overdue = pending.filter(t => daysBetween(t.due) < 0);
  const todayDue = pending.filter(t => daysBetween(t.due) === 0);
  const soon = pending.filter(t => { const d = daysBetween(t.due); return d > 0 && d <= 2; });

  const messages = [];
  if (overdue.length) messages.push({ msg: `⚠ Tienes ${overdue.length} tarea${overdue.length>1?'s':''} atrasada${overdue.length>1?'s':''}`, type: 'danger' });
  if (todayDue.length) messages.push({ msg: `📅 ${todayDue.length} tarea${todayDue.length>1?'s':''} vence${todayDue.length>1?'n':''} hoy`, type: 'warning' });
  if (soon.length) messages.push({ msg: `⏰ ${soon.length} tarea${soon.length>1?'s':''} vence${soon.length>1?'n':''} en los próximos 2 días`, type: 'warning' });

  // Show one notification per session per category
  messages.forEach((m, i) => setTimeout(() => notify(m.msg, m.type), i * 4000));

  // Native browser notification if permitted and we haven't notified today
  if ('Notification' in window && Notification.permission === 'granted' && !yesterday.includes('native')) {
    if (overdue.length || todayDue.length) {
      new Notification('Planificador Kanban', {
        body: [
          overdue.length ? `${overdue.length} atrasadas` : '',
          todayDue.length ? `${todayDue.length} vencen hoy` : ''
        ].filter(Boolean).join(' · '),
        icon: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">📋</text></svg>'
      });
      state.notifiedToday = [today, ['native']];
      saveState();
    }
  }
}

function requestNotifPermission() {
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission();
  }
}

// Rich text editor — reusable setup
function setupRichText(editor, toolbar) {
  const focus = () => editor.focus();

  toolbar.querySelectorAll('button[data-rt]').forEach(btn => {
    btn.addEventListener('mousedown', e => e.preventDefault());
    btn.addEventListener('click', () => {
      focus();
      document.execCommand(btn.dataset.rt, false, null);
      updateState();
    });
  });

  const blockSel = toolbar.querySelector('[data-rt-block]');
  if (blockSel) blockSel.addEventListener('change', e => {
    focus();
    document.execCommand('formatBlock', false, e.target.value);
    e.target.value = 'P';
  });

  const linkBtn = toolbar.querySelector('[data-rt-link]');
  if (linkBtn) {
    linkBtn.addEventListener('mousedown', e => e.preventDefault());
    linkBtn.addEventListener('click', () => {
      const sel = window.getSelection();
      const hasSelection = sel && sel.toString().length > 0;
      const url = prompt('URL del enlace:', 'https://');
      if (!url) return;
      focus();
      if (hasSelection) {
        document.execCommand('createLink', false, url);
      } else {
        document.execCommand('insertHTML', false, `<a href="${escapeHtml(url)}" target="_blank">${escapeHtml(url)}</a>`);
      }
    });
  }

  const codeBtn = toolbar.querySelector('[data-rt-inline-code]');
  if (codeBtn) {
    codeBtn.addEventListener('mousedown', e => e.preventDefault());
    codeBtn.addEventListener('click', () => {
      const sel = window.getSelection();
      const text = sel ? sel.toString() : '';
      focus();
      document.execCommand('insertHTML', false, text ? `<code>${escapeHtml(text)}</code>` : '<code>código</code>');
    });
  }

  const taskBtn = toolbar.querySelector('[data-rt-task]');
  if (taskBtn) {
    taskBtn.addEventListener('mousedown', e => e.preventDefault());
    taskBtn.addEventListener('click', () => {
      focus();
      document.execCommand('insertHTML', false, '<div>☐ </div>');
    });
  }

  const colorIn = toolbar.querySelector('[data-rt-color]');
  if (colorIn) colorIn.addEventListener('input', e => {
    focus();
    document.execCommand('foreColor', false, e.target.value);
  });

  const hiBtn = toolbar.querySelector('[data-rt-highlight]');
  if (hiBtn) {
    hiBtn.addEventListener('mousedown', e => e.preventDefault());
    hiBtn.addEventListener('click', () => {
      focus();
      document.execCommand('hiliteColor', false, '#fff59d');
    });
  }

  function updateState() {
    ['bold','italic','underline','strikeThrough'].forEach(cmd => {
      const btn = toolbar.querySelector(`[data-rt="${cmd}"]`);
      if (btn) btn.classList.toggle('active', document.queryCommandState(cmd));
    });
  }
  editor.addEventListener('keyup', updateState);
  editor.addEventListener('mouseup', updateState);

  // Paste as plain text
  editor.addEventListener('paste', e => {
    e.preventDefault();
    const text = (e.clipboardData || window.clipboardData).getData('text/plain');
    document.execCommand('insertText', false, text);
  });

  // Ctrl/Cmd-click on ☐ / ☑ to toggle
  editor.addEventListener('click', e => {
    if (!(e.ctrlKey || e.metaKey)) return;
    const range = document.caretRangeFromPoint ? document.caretRangeFromPoint(e.clientX, e.clientY) : null;
    if (!range) return;
    const node = range.startContainer;
    if (node.nodeType !== 3) return;
    const txt = node.nodeValue;
    const idx = range.startOffset;
    const pos = Math.max(txt.lastIndexOf('☐', idx), txt.lastIndexOf('☑', idx));
    if (pos < 0) return;
    const ch = txt[pos];
    node.nodeValue = txt.slice(0, pos) + (ch === '☐' ? '☑' : '☐') + txt.slice(pos + 1);
  });
}

setupRichText(document.getElementById('taskNotes'), document.getElementById('rtToolbar'));
setupRichText(document.getElementById('subNotes'), document.getElementById('subRtToolbar'));

// Wire up
document.getElementById('search').addEventListener('input', render);
document.getElementById('filterPriority').addEventListener('change', render);
document.getElementById('filterTag').addEventListener('change', render);
document.getElementById('filtersBtn').addEventListener('click', e => {
  e.stopPropagation();
  document.getElementById('filtersPanel').classList.toggle('show');
});
document.getElementById('filtersPanel').addEventListener('click', e => e.stopPropagation());
document.addEventListener('click', () => document.getElementById('filtersPanel').classList.remove('show'));
document.getElementById('closeModal').addEventListener('click', closeModal);
document.getElementById('cancelBtn').addEventListener('click', closeModal);
document.getElementById('saveBtn').addEventListener('click', saveTask);
document.getElementById('deleteTaskBtn').addEventListener('click', deleteTask);
document.getElementById('taskRecurring').addEventListener('change', updateRecurringUI);
document.getElementById('recurringPeriod').addEventListener('change', updateRecurringUI);
document.getElementById('addSubtaskBtn').addEventListener('click', () => openSubtaskModal(null));
document.getElementById('closeSubtaskModal').addEventListener('click', closeSubtaskModal);
document.getElementById('cancelSubBtn').addEventListener('click', closeSubtaskModal);
document.getElementById('saveSubBtn').addEventListener('click', saveSubtaskModal);
document.getElementById('deleteSubtaskBtn').addEventListener('click', deleteSubtaskFromModal);
document.getElementById('exportBtn').addEventListener('click', exportData);
document.getElementById('importBtn').addEventListener('click', () => document.getElementById('importFile').click());
document.getElementById('importFile').addEventListener('change', e => {
  if (e.target.files[0]) importData(e.target.files[0]);
  e.target.value = '';
});
document.getElementById('themeBtn').addEventListener('click', () => {
  state.theme = state.theme === 'dark' ? 'light' : 'dark';
  saveState();
  applyTheme();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    // Close sub-modal first if it's open
    const subModal = document.getElementById('subtaskModal');
    if (subModal.classList.contains('active')) {
      closeSubtaskModal();
      return;
    }
    closeModal();
  }
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && document.getElementById('modal').classList.contains('active')) {
    saveTask();
  }
  if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
    e.preventDefault();
    document.getElementById('search').focus();
  }
  // Ctrl/Cmd + "+" → nueva tarea (acepta también la tecla "+" del teclado numérico)
  if ((e.ctrlKey || e.metaKey) && (e.key === '+' || e.key === 'Add')) {
    e.preventDefault();
    if (!document.getElementById('modal').classList.contains('active') &&
        !document.getElementById('subtaskModal').classList.contains('active')) {
      openModal();
    }
  }
});

// Init
initTagsWidget();
const fpOpts       = { dateFormat: 'd/m/Y', locale: 'es', allowInput: true,  disableMobile: false };
const fpFilterOpts = { dateFormat: 'Y-m-d', locale: 'es', allowInput: false, disableMobile: false, onChange: () => render() };
fpTaskDue = flatpickr('#taskDue',     fpOpts);
fpSubDue  = flatpickr('#subDue',      fpOpts);
const fpFrom = flatpickr('#filterFrom', fpFilterOpts);
const fpTo   = flatpickr('#filterTo',   fpFilterOpts);
document.getElementById('clearDates').addEventListener('click', e => { e.stopPropagation(); fpFrom.clear(); fpTo.clear(); render(); });

applyTheme();
render();
requestNotifPermission();
checkDueAlerts();
// Re-check alerts hourly
setInterval(checkDueAlerts, 3600000);

// Demo data on first run
if (state.tasks.length === 0) {
  state.tasks = [
    { id: uid(), title: '¡Bienvenido! Haz click en una tarjeta para editarla', notes: 'Atajos: Ctrl++ = nueva tarea, Ctrl+K = buscar, Ctrl+Enter = guardar, Esc = cerrar', priority: 'med', status: 'todo', tags: ['ejemplo'], subtasks: [{text:'Crear tu primera tarea',done:false},{text:'Probar arrastrar entre columnas',done:false}], createdAt: new Date().toISOString(), due: null },
    { id: uid(), title: 'Probar el historial completo', notes: 'A diferencia de Todoist, aquí TODAS las tareas completadas se guardan para siempre.', priority: 'low', status: 'done', tags: ['ejemplo'], subtasks: [], createdAt: new Date().toISOString(), completedAt: new Date().toISOString() }
  ];
  saveState();
  render();
}
