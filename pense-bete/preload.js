const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('bureau', {
  load: () => ipcRenderer.invoke('load'),
  saveTasks: (tasks) => ipcRenderer.invoke('save-tasks', tasks),
  setSetting: (key, value) => ipcRenderer.invoke('set-setting', key, value),
  notify: (id, title, body) => ipcRenderer.send('notify', id, title, body),
  hide: () => ipcRenderer.send('hide'),
  onSettings: (fn) => ipcRenderer.on('settings', (_e, settings) => fn(settings)),
  onOpenTask: (fn) => ipcRenderer.on('open-task', (_e, id) => fn(id)),
});
