/* global Tasks, bureau */
const $ = (selector) => document.querySelector(selector);
let tasks = [];
let editingId = null;
let showDone = false;
let undoTasks = null;
let toastTimer;

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function toast(message, previousTasks = null) {
  undoTasks = previousTasks;
  $('#toast span').textContent = message;
  $('#toast button').hidden = !previousTasks;
  $('#toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 7000);
}

function commit(next) {
  tasks = next;
  render();
  bureau.saveTasks(tasks).catch(() => {
    toast("Enregistrement impossible. Vérifiez l'espace disque, puis modifiez une tâche pour réessayer.");
  });
}

const replace = (id, change) => tasks.map((t) => (t.id === id ? change(t) : t));

function edit(id) {
  editingId = id;
  render();
  $('.editor input')?.focus();
  $('.editor')?.scrollIntoView({ block: 'nearest' });
}

function closeEditor(id) {
  editingId = null;
  render();
  document.querySelector(`[data-id="${id}"] .open`)?.focus();
}

function editorFor(task) {
  const text = el('input', { type: 'text', value: task.text, maxLength: 300, required: true });
  text.setAttribute('aria-label', 'Tâche');
  const note = el('textarea', { value: task.note, placeholder: 'Détails' });
  note.setAttribute('aria-label', 'Détails');
  const due = el('input', { type: 'datetime-local', value: task.due });
  due.setAttribute('aria-label', 'Échéance');
  const important = el('input', { type: 'checkbox', checked: task.important });
  const remove = el('button', { type: 'button', className: 'delete', textContent: 'Supprimer' });
  const cancel = el('button', { type: 'button', textContent: 'Annuler' });

  const form = el('form', { className: 'editor' },
    text, note, due,
    el('label', { className: 'check' }, important, ' Important'),
    el('div', { className: 'actions' },
      el('button', { type: 'submit', className: 'primary', textContent: 'Enregistrer' }), cancel, remove));

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!text.value.trim()) return;
    editingId = null;
    commit(replace(task.id, (t) => ({
      ...t, text: text.value.trim(), note: note.value.trim(), due: due.value, important: important.checked,
    })));
  });
  form.addEventListener('keydown', (event) => { if (event.key === 'Escape') closeEditor(task.id); });
  cancel.addEventListener('click', () => closeEditor(task.id));
  remove.addEventListener('click', () => {
    const before = tasks;
    editingId = null;
    commit(tasks.filter((t) => t.id !== task.id));
    toast('Tâche supprimée.', before);
  });
  return form;
}

function rowFor(task) {
  const now = new Date();
  const done = task.status === 'done';
  const li = el('li', { className: `task ${task.status}${task.important ? ' important' : ''}` });
  li.dataset.id = task.id;

  const box = el('input', { type: 'checkbox', checked: done });
  box.setAttribute('aria-label', `Terminée : ${task.text}`);
  box.addEventListener('change', () =>
    commit(replace(task.id, (t) => Tasks.withStatus(t, box.checked ? 'done' : 'todo'))));
  li.append(el('div', { className: 'tick' }, box));

  if (editingId === task.id) {
    li.append(editorFor(task));
    return li;
  }

  const open = el('button', { type: 'button', className: 'open', title: 'Modifier' },
    el('span', { className: 'text', textContent: task.text }));
  if (task.due && !done) {
    const late = Tasks.isLate(task, now);
    open.append(el('span', {
      className: `meta${late ? ' late' : ''}`,
      textContent: `${late ? 'En retard : ' : ''}${Tasks.formatDue(task.due, now)}`,
    }));
  }
  if (task.note && !done) open.append(el('span', { className: 'meta', textContent: task.note }));
  open.addEventListener('click', () => edit(task.id));
  li.append(open);

  if (!done) {
    const doing = task.status === 'doing';
    const step = el('button', { type: 'button', className: 'step', textContent: doing ? 'Pause' : 'Commencer' });
    step.addEventListener('click', () =>
      commit(replace(task.id, (t) => Tasks.withStatus(t, doing ? 'todo' : 'doing'))));
    li.append(step);
  }
  return li;
}

function render() {
  const { doing, todo, done } = Tasks.group(tasks);
  const open = doing.length + todo.length;
  $('#count').textContent = tasks.length ? `${done.length} sur ${tasks.length} faites` : '';

  const list = $('#list');
  const scroll = list.scrollTop;
  const content = [];
  if (!open) {
    content.push(el('p', {
      className: 'empty',
      textContent: done.length ? 'Tout est fait.' : 'Écrivez votre première tâche ci-dessus, puis appuyez sur Entrée.',
    }));
  }
  if (doing.length) content.push(el('h2', { textContent: `En cours (${doing.length})` }), el('ul', {}, ...doing.map(rowFor)));
  if (todo.length) content.push(el('h2', { textContent: `À faire (${todo.length})` }), el('ul', {}, ...todo.map(rowFor)));
  if (done.length) {
    const toggle = el('button', { type: 'button', textContent: `${showDone ? '▾' : '▸'} Terminées (${done.length})` });
    toggle.setAttribute('aria-expanded', showDone);
    toggle.addEventListener('click', () => { showDone = !showDone; render(); });
    const clear = el('button', { type: 'button', className: 'clear', textContent: 'Tout effacer' });
    clear.addEventListener('click', () => {
      const before = tasks;
      commit(tasks.filter((t) => t.status !== 'done'));
      toast('Tâches terminées effacées.', before);
    });
    content.push(el('h2', {}, toggle, ...(showDone ? [clear] : [])));
    if (showDone) content.push(el('ul', {}, ...done.map(rowFor)));
  }
  list.replaceChildren(...content);
  list.scrollTop = scroll;
}

function applySettings(settings) {
  document.body.dataset.color = settings.color;
  $(`#colors input[value="${settings.color}"]`).checked = true;
  $('#pin').setAttribute('aria-pressed', settings.onTop);
  $('#autostart').checked = settings.autoStart;
}

function checkReminders() {
  const now = new Date();
  const due = tasks.filter((t) => Tasks.needsReminder(t, now));
  if (due.length) {
    for (const t of due) bureau.notify(t.id, t.text, `Prévu ${Tasks.formatDue(t.due, now)}`);
    const ids = new Set(due.map((t) => t.id));
    tasks = tasks.map((t) => (ids.has(t.id) ? { ...t, remindedFor: t.due } : t));
    bureau.saveTasks(tasks).catch(() => {});
  }
  // Rafraîchit « demain », « en retard »… sans perdre une saisie ni le focus en cours.
  if (!editingId && !$('#list').contains(document.activeElement)) render();
}

$('#add').addEventListener('submit', (event) => {
  event.preventDefault();
  const text = $('#new-text').value.trim();
  if (text) {
    commit([...tasks, Tasks.create({ text, due: $('#new-due').value, important: $('#new-important').checked })]);
    $('#add').reset();
  }
  $('#new-text').focus();
});
$('#toast button').addEventListener('click', () => {
  // Remet les tâches retirées sans annuler ce qui a changé depuis.
  const present = new Set(tasks.map((t) => t.id));
  commit([...tasks, ...undoTasks.filter((t) => !present.has(t.id))]);
  $('#toast').hidden = true;
});
$('#pin').addEventListener('click', () =>
  bureau.setSetting('onTop', $('#pin').getAttribute('aria-pressed') !== 'true'));
$('#hide').addEventListener('click', () => bureau.hide());
$('#menu-button').addEventListener('click', () => {
  $('#menu').hidden = !$('#menu').hidden;
  $('#menu-button').setAttribute('aria-expanded', !$('#menu').hidden);
});
$('#colors').addEventListener('change', (event) => bureau.setSetting('color', event.target.value));
$('#autostart').addEventListener('change', (event) => bureau.setSetting('autoStart', event.target.checked));

bureau.onSettings(applySettings);
bureau.onOpenTask((id) => { if (tasks.some((t) => t.id === id)) edit(id); });
bureau.load().then((data) => {
  tasks = data.tasks;
  applySettings(data.settings);
  render();
  checkReminders();
  setInterval(checkReminders, 15000);
});
