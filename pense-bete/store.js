const fs = require('node:fs');

const EMPTY = { tasks: [], settings: {} };

function load(file) {
  let raw;
  try {
    raw = fs.readFileSync(file, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return structuredClone(EMPTY);
    throw err;
  }
  try {
    const data = JSON.parse(raw);
    if (!Array.isArray(data.tasks)) throw new Error('format inattendu');
    return { tasks: data.tasks, settings: data.settings || {} };
  } catch {
    // Fichier illisible : on le met de côté au lieu de l'écraser.
    fs.renameSync(file, `${file}.illisible-${Date.now()}`);
    return structuredClone(EMPTY);
  }
}

// Écriture puis renommage : une coupure de courant ne laisse pas un fichier à moitié écrit.
function save(file, data) {
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file);
}

module.exports = { load, save };
