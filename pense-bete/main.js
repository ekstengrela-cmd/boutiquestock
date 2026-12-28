const { app, BrowserWindow, Menu, Notification, Tray, dialog, ipcMain, screen } = require('electron');
const path = require('node:path');
const store = require('./store');

const ICON = path.join(__dirname, 'assets', 'icon.png');
const COLORS = ['blanc', 'jaune', 'vert', 'bleu', 'rose'];
const DEFAULT_SIZE = { width: 340, height: 520 };

let win;
let tray;
let data;
let file;
let quitting = false;
const liveNotifications = new Set(); // évite que le ramasse-miettes les supprime avant le clic

// Au démarrage de Windows, on relance electron.exe avec le dossier de l'application.
const loginItem = { path: process.execPath, args: [`"${app.getAppPath()}"`] };

function currentSettings() {
  return {
    color: COLORS.includes(data.settings.color) ? data.settings.color : 'blanc',
    onTop: !!data.settings.onTop,
    autoStart: process.platform === 'win32' && app.getLoginItemSettings(loginItem).openAtLogin,
  };
}

function setSetting(key, value) {
  if (key === 'color' && COLORS.includes(value)) {
    data.settings.color = value;
  } else if (key === 'onTop') {
    data.settings.onTop = !!value;
    win.setAlwaysOnTop(!!value);
  } else if (key === 'autoStart') {
    app.setLoginItemSettings({ ...loginItem, openAtLogin: !!value });
  } else {
    return;
  }
  store.save(file, data);
  refreshTrayMenu();
  win.webContents.send('settings', currentSettings());
}

// Position enregistrée, sauf si l'écran correspondant n'est plus branché.
function startBounds() {
  const b = data.settings.bounds;
  if (b) {
    const area = screen.getDisplayMatching(b).workArea;
    const visible =
      b.x < area.x + area.width - 60 && b.x + b.width > area.x + 60 &&
      b.y >= area.y - 10 && b.y < area.y + area.height - 60;
    if (visible) return b;
  }
  const area = screen.getPrimaryDisplay().workArea;
  return { ...DEFAULT_SIZE, x: area.x + area.width - DEFAULT_SIZE.width - 24, y: area.y + 24 };
}

function showWindow() {
  win.show();
  win.focus();
}

function createWindow() {
  win = new BrowserWindow({
    ...startBounds(),
    minWidth: 280,
    minHeight: 300,
    frame: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: !!data.settings.onTop,
    icon: ICON,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      backgroundThrottling: false, // les rappels doivent partir même fenêtre masquée
    },
  });
  win.loadFile(path.join(__dirname, 'ui', 'index.html'));

  let timer;
  const rememberBounds = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (win.isDestroyed() || win.isMinimized()) return;
      data.settings.bounds = win.getBounds();
      store.save(file, data);
    }, 400);
  };
  win.on('move', rememberBounds);
  win.on('resize', rememberBounds);
  win.on('close', (event) => {
    if (quitting) return;
    event.preventDefault();
    win.hide();
  });
}

function refreshTrayMenu() {
  const s = currentSettings();
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Afficher le pense-bête', click: showWindow },
    { type: 'separator' },
    { label: 'Toujours au premier plan', type: 'checkbox', checked: s.onTop, click: (i) => setSetting('onTop', i.checked) },
    { label: 'Ouvrir au démarrage de Windows', type: 'checkbox', checked: s.autoStart, visible: process.platform === 'win32', click: (i) => setSetting('autoStart', i.checked) },
    { type: 'separator' },
    { label: 'Quitter', click: () => app.quit() },
  ]));
}

app.commandLine.appendSwitch('lang', 'fr'); // dates saisies en jj/mm/aaaa

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.setAppUserModelId(process.execPath); // requis par les notifications Windows
  app.on('second-instance', () => win && showWindow());
  app.on('before-quit', () => { quitting = true; });

  app.whenReady().then(() => {
    file = path.join(app.getPath('userData'), 'taches.json');
    data = store.load(file);

    ipcMain.handle('load', () => ({ tasks: data.tasks, settings: currentSettings() }));
    ipcMain.handle('save-tasks', (_e, tasks) => {
      data.tasks = tasks;
      store.save(file, data);
    });
    ipcMain.handle('set-setting', (_e, key, value) => setSetting(key, value));
    ipcMain.on('hide', () => win.hide());
    ipcMain.on('notify', (_e, id, title, body) => {
      const n = new Notification({ title, body, icon: ICON });
      liveNotifications.add(n);
      n.on('click', () => {
        showWindow();
        win.webContents.send('open-task', id);
      });
      n.on('close', () => liveNotifications.delete(n));
      n.show();
      // Windows peut bloquer les notifications : la fenêtre réapparaît aussi, sans voler le clavier.
      win.showInactive();
      win.moveTop();
    });

    createWindow();
    tray = new Tray(ICON);
    tray.setToolTip('Pense-bête');
    tray.on('click', showWindow);
    refreshTrayMenu();
  }).catch((err) => {
    dialog.showErrorBox('Pense-bête', `Impossible de démarrer : ${err.message}`);
    app.exit(1);
  });
}
