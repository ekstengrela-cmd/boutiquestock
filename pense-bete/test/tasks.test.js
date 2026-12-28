const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Tasks = require('../tasks');
const store = require('../store');

const now = new Date(2026, 11, 28, 10, 0);

test('rappel une seule fois, réarmé si on change l’échéance', () => {
  let t = Tasks.create({ text: ' Appeler ', due: '2026-12-28T10:00' }, now);
  assert.equal(t.text, 'Appeler');
  assert.ok(Tasks.needsReminder(t, now));
  t = { ...t, remindedFor: t.due };
  assert.ok(!Tasks.needsReminder(t, now));
  assert.ok(Tasks.isLate(t, now));
  assert.ok(Tasks.needsReminder({ ...t, due: '2026-12-28T09:00' }, now));
  assert.ok(!Tasks.needsReminder(Tasks.withStatus({ ...t, remindedFor: '' }, 'done', now), now));
  assert.ok(!Tasks.isLate({ ...t, due: '2026-12-28T10:01' }, now));
});

test('tri : importantes, puis échéance, puis sans date', () => {
  const make = (text, due, important) => Tasks.create({ text, due, important }, now);
  const list = [make('sans'), make('tard', '2026-12-30T08:00'), make('tot', '2026-12-29T08:00'), make('imp', '', true)];
  assert.deepEqual(Tasks.group(list).todo.map((t) => t.text), ['imp', 'tot', 'tard', 'sans']);
});

test('dates lisibles', () => {
  assert.equal(Tasks.formatDue('2026-12-28T14:30', now), "aujourd'hui à 14:30");
  assert.equal(Tasks.formatDue('2026-12-29T00:05', now), 'demain à 00:05');
  assert.equal(Tasks.formatDue('2026-12-27T23:00', now), 'hier à 23:00');
  assert.equal(Tasks.formatDue('2026-12-31T09:00', now), 'jeudi à 09:00');
  assert.match(Tasks.formatDue('2027-01-15T09:00', now), /15 janv\. 2027/);
});

test('enregistrement, et fichier abîmé mis de côté', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pense-bete-'));
  const file = path.join(dir, 'taches.json');
  assert.deepEqual(store.load(file).tasks, []);
  store.save(file, { tasks: [{ id: 'a' }], settings: { color: 'vert' } });
  assert.deepEqual(store.load(file), { tasks: [{ id: 'a' }], settings: { color: 'vert' } });
  fs.writeFileSync(file, '{"tasks": [');
  assert.deepEqual(store.load(file).tasks, []);
  assert.equal(fs.readdirSync(dir).filter((f) => f.includes('illisible')).length, 1);
  fs.rmSync(dir, { recursive: true });
});
