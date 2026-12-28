// Logique des tâches, sans dépendance à Electron ni au DOM : utilisée par
// l'interface (balise <script>) et par les tests (require).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Tasks = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const STATUSES = ['todo', 'doing', 'done'];

  function create({ text, due = '', important = false }, now = new Date()) {
    return {
      id: `${now.getTime().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      text: text.trim(),
      note: '',
      due, // heure locale « AAAA-MM-JJTHH:MM », ou vide
      important,
      status: 'todo',
      createdAt: now.toISOString(),
      doneAt: null,
      remindedFor: '', // échéance déjà rappelée ; la changer réarme le rappel
    };
  }

  function withStatus(task, status, now = new Date()) {
    return { ...task, status, doneAt: status === 'done' ? now.toISOString() : null };
  }

  function isLate(task, now = new Date()) {
    return task.status !== 'done' && !!task.due && new Date(task.due) <= now;
  }

  function needsReminder(task, now = new Date()) {
    return isLate(task, now) && task.remindedFor !== task.due;
  }

  // Importantes d'abord, puis échéance la plus proche, puis ordre d'ajout.
  function compareOpen(a, b) {
    if (a.important !== b.important) return a.important ? -1 : 1;
    if (a.due !== b.due) {
      if (!a.due) return 1;
      if (!b.due) return -1;
      return a.due < b.due ? -1 : 1;
    }
    return a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0;
  }

  function group(tasks) {
    const of = (status) => tasks.filter((t) => t.status === status);
    return {
      doing: of('doing').sort(compareOpen),
      todo: of('todo').sort(compareOpen),
      done: of('done').sort((a, b) => (a.doneAt < b.doneAt ? 1 : -1)),
    };
  }

  function formatDue(due, now = new Date()) {
    const d = new Date(due);
    const midnight = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate());
    const days = Math.round((midnight(d) - midnight(now)) / 86400000);
    const time = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    let day;
    if (days === 0) day = "aujourd'hui";
    else if (days === 1) day = 'demain';
    else if (days === -1) day = 'hier';
    else if (days > 1 && days < 7) day = d.toLocaleDateString('fr-FR', { weekday: 'long' });
    else {
      const options = { day: 'numeric', month: 'short' };
      if (d.getFullYear() !== now.getFullYear()) options.year = 'numeric';
      day = d.toLocaleDateString('fr-FR', options);
    }
    return `${day} à ${time}`;
  }

  return { STATUSES, create, withStatus, isLate, needsReminder, group, formatDue };
});
