const COLUMNS = [
  { id: 'todo', title: '📥 Por hacer' },
  { id: 'doing', title: '⚡ En curso' },
  { id: 'done', title: '✅ Hecho' }
];
const STORAGE_KEY = 'planificador_kanban_v1';

let state = loadState();
let editingId = null;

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

function getFilteredTasks() {
  const q = document.getElementById('search').value.toLowerCase().trim();
  const fp = document.getElementById('filterPriority').value;
  const ft = document.getElementById('filterTag').value;
  return state.tasks.filter(t => {
    if (t.archived) return false;
    if (fp && t.priority !== fp) return false;
    if (ft && !(t.tags || []).includes(ft)) return false;
    if (q) {
      const notesText = stripHtml(t.notes||'');
      const hay = (t.title + ' ' + notesText + ' ' + (t.tags||[]).join(' ')).toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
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
  const board = document.getElementById('board');
  const tasks = getFilteredTasks();
  const sortedTasks = [...tasks].sort((a, b) => {
    const pri = { high: 0, med: 1, low: 2 };
    if (a.priority !== b.priority) return pri[a.priority] - pri[b.priority];
    if (a.due && b.due) return a.due.localeCompare(b.due);
    if (a.due) return -1;
    if (b.due) return 1;
    return (b.createdAt||'').localeCompare(a.createdAt||'');
  });

  board.innerHTML = COLUMNS.map(col => {
    const colTasks = sortedTasks.filter(t => t.status === col.id);
    return `
      <div class="column" data-col="${col.id}">
        <div class="column-header">
          <span>${col.title}</span>
          <span class="count">${colTasks.length}</span>
        </div>
        <div class="column-body" data-col="${col.id}">
          ${colTasks.map(renderCard).join('')}
        </div>
        <button class="add-task-btn" data-col="${col.id}">+ Añadir tarea</button>
      </div>
    `;
  }).join('');

  // Stats
  const total = state.tasks.length;
  const active = state.tasks.filter(t => t.status !== 'done' && !t.archived).length;
  const completed = state.tasks.filter(t => t.status === 'done' || t.archived).length;
  document.getElementById('stats').textContent = `${active} activas · ${completed} completadas · ${total} total`;

  attachBoardEvents();
}

function renderCard(t) {
  const subDone = (t.subtasks||[]).filter(s => s.done).length;
  const subTotal = (t.subtasks||[]).length;
  const dCls = dueClass(t.due, t.status);
  const tags = (t.tags||[]).filter(Boolean).slice(0,3).map(tg => `<span class="tag">${escapeHtml(tg)}</span>`).join('');
  return `
    <div class="card" draggable="true" data-id="${t.id}" data-priority="${t.priority||'med'}">
      <div class="card-title">${escapeHtml(t.title)}</div>
      <div class="card-meta">
        ${tags}
        ${t.due ? `<span class="due ${dCls}">📅 ${dueLabel(t.due)}</span>` : ''}
        ${t.notes ? '<span class="due">📝</span>' : ''}
      </div>
      ${subTotal ? `
        <div class="subtask-count">${subDone}/${subTotal} subtareas</div>
        <div class="progress-bar"><div class="progress-fill" style="width:${subTotal?subDone/subTotal*100:0}%"></div></div>
      ` : ''}
    </div>
  `;
}

function attachBoardEvents() {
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
      const id = e.dataTransfer.getData('text/plain');
      const newStatus = body.dataset.col;
      const t = state.tasks.find(x => x.id === id);
      if (t && t.status !== newStatus) {
        const wasDone = t.status === 'done';
        t.status = newStatus;
        if (newStatus === 'done' && !wasDone) {
          t.completedAt = new Date().toISOString();
        }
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
  document.getElementById('taskDue').value = t ? (t.due||'') : '';
  document.getElementById('taskStatus').value = t ? t.status : defaultStatus;
  document.getElementById('taskTags').value = t ? (t.tags||[]).join(', ') : '';
  document.getElementById('deleteTaskBtn').style.display = t ? 'inline-block' : 'none';
  renderSubtasks(t ? (t.subtasks||[]) : []);
  document.getElementById('modal').classList.add('active');
  setTimeout(() => document.getElementById('taskTitle').focus(), 50);
}
function closeModal() {
  document.getElementById('modal').classList.remove('active');
  editingId = null;
}
// Working buffer of subtasks while the main modal is open.
// Each subtask: { id, title, notes (HTML), due, done }
let workingSubtasks = [];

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
  document.getElementById('subDue').value = s.due || '';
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
    due: document.getElementById('subDue').value || null,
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
    due: document.getElementById('taskDue').value || null,
    status: document.getElementById('taskStatus').value,
    tags: document.getElementById('taskTags').value.split(',').map(t => t.trim()).filter(Boolean),
    subtasks: readSubtasks()
  };
  if (editingId) {
    const t = state.tasks.find(x => x.id === editingId);
    const wasDone = t.status === 'done';
    Object.assign(t, data);
    if (data.status === 'done' && !wasDone) t.completedAt = new Date().toISOString();
    if (data.status !== 'done') t.completedAt = null;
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

// History
function openHistory() {
  document.getElementById('historyModal').classList.add('active');
  renderHistory();
}
function renderHistory() {
  const q = document.getElementById('historySearch').value.toLowerCase().trim();
  const list = document.getElementById('historyList');
  const completed = state.tasks
    .filter(t => t.completedAt || t.status === 'done')
    .filter(t => {
      if (!q) return true;
      const hay = (t.title + ' ' + stripHtml(t.notes||'') + ' ' + (t.tags||[]).join(' ')).toLowerCase();
      return hay.includes(q);
    })
    .sort((a, b) => (b.completedAt||'').localeCompare(a.completedAt||''));

  if (completed.length === 0) {
    list.innerHTML = '<p style="color:var(--text-dim);text-align:center;padding:24px;">Aún no hay tareas completadas.</p>';
    return;
  }
  list.innerHTML = `
    <p style="color:var(--text-dim);font-size:12px;margin-bottom:10px;">
      📦 ${completed.length} tareas completadas · se guardan para siempre
    </p>
  ` + completed.map(t => `
    <div class="history-row">
      <span>${{'high':'🔴','med':'🟡','low':'🟢'}[t.priority]||'⚪'}</span>
      <span class="title">
        <strong>${escapeHtml(t.title)}</strong>
        ${(t.tags||[]).length ? '<br><small style="color:var(--text-dim)">'+t.tags.map(escapeHtml).join(' · ')+'</small>' : ''}
      </span>
      <span class="date">${t.completedAt ? new Date(t.completedAt).toLocaleString('es-ES',{dateStyle:'short',timeStyle:'short'}) : '—'}</span>
      <button class="icon-btn" data-restore="${t.id}" title="Restaurar a Por hacer">↺</button>
    </div>
  `).join('');
  list.querySelectorAll('[data-restore]').forEach(btn => {
    btn.addEventListener('click', () => {
      const t = state.tasks.find(x => x.id === btn.dataset.restore);
      t.status = 'todo';
      t.archived = false;
      t.completedAt = null;
      saveState();
      renderHistory();
      render();
      notify('Tarea restaurada', 'success');
    });
  });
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
document.getElementById('closeModal').addEventListener('click', closeModal);
document.getElementById('cancelBtn').addEventListener('click', closeModal);
document.getElementById('saveBtn').addEventListener('click', saveTask);
document.getElementById('deleteTaskBtn').addEventListener('click', deleteTask);
document.getElementById('addSubtaskBtn').addEventListener('click', () => openSubtaskModal(null));
document.getElementById('closeSubtaskModal').addEventListener('click', closeSubtaskModal);
document.getElementById('cancelSubBtn').addEventListener('click', closeSubtaskModal);
document.getElementById('saveSubBtn').addEventListener('click', saveSubtaskModal);
document.getElementById('deleteSubtaskBtn').addEventListener('click', deleteSubtaskFromModal);
document.getElementById('historyBtn').addEventListener('click', openHistory);
document.getElementById('closeHistory').addEventListener('click', () => document.getElementById('historyModal').classList.remove('active'));
document.getElementById('historySearch').addEventListener('input', renderHistory);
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
    document.getElementById('historyModal').classList.remove('active');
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
