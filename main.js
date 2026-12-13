// Pigeon Tower — برج الحمام الراقص
// Electron main process: transparent click-through overlay + tray menu.
const { app, BrowserWindow, Tray, Menu, nativeImage, globalShortcut, ipcMain, screen } = require('electron');
const path = require('path');

let win = null;
let tray = null;

const state = {
  musicStatus: 'Music: Listening (dancing)',
  danceToMusic: true,
  demoDance: false,
  mode: 'tower', // tower | free | disco
  pigeonCount: 10,
  puffer: true,
  theme: 'night', // day | sunset | night
  batterySaver: false,
  startAtLogin: false,
  wallpaperMode: 'overlay', // overlay | wallpaper
};

function send(command) {
  if (win && !win.isDestroyed()) win.webContents.send('pigeon-command', command);
}

function applyWallpaperMode() {
  if (!win) return;
  if (state.wallpaperMode === 'wallpaper') {
    // Approximation only: Windows has no public API for a true
    // behind-the-icons wallpaper window from Electron. We drop
    // always-on-top and focus so it sits behind normal windows.
    // A real wallpaper needs the undocumented WorkerW trick.
    win.setAlwaysOnTop(false);
    win.setFocusable(false);
    win.blur();
  } else {
    win.setFocusable(false);
    win.setAlwaysOnTop(true, 'screen-saver');
  }
}

function buildTrayMenu() {
  const radio = (label, checked, click) => ({ label, type: 'radio', checked, click });
  const check = (label, checked, click) => ({ label, type: 'checkbox', checked, click });

  return Menu.buildFromTemplate([
    { label: state.musicStatus, enabled: false },
    { type: 'separator' },
    check('Dance to my music', state.danceToMusic, (item) => {
      state.danceToMusic = item.checked;
      send({ type: 'dance-to-music', value: item.checked });
      refreshTray();
    }),
    check('Demo dance', state.demoDance, (item) => {
      state.demoDance = item.checked;
      send({ type: 'demo-dance', value: item.checked });
      refreshTray();
    }),
    { type: 'separator' },
    {
      label: 'Mode',
      submenu: [
        radio('Tower (برج الحمام)', state.mode === 'tower', () => { state.mode = 'tower'; send({ type: 'mode', value: 'tower' }); refreshTray(); }),
        radio('Free fly (طيران حر)', state.mode === 'free', () => { state.mode = 'free'; send({ type: 'mode', value: 'free' }); refreshTray(); }),
        radio('Disco (ديسكو)', state.mode === 'disco', () => { state.mode = 'disco'; send({ type: 'mode', value: 'disco' }); refreshTray(); }),
      ],
    },
    { type: 'separator' },
    { label: 'Play Feeding Frenzy', click: () => send({ type: 'feeding-frenzy' }) },
    { label: 'Drop seeds for pigeons', click: () => send({ type: 'drop-seeds' }) },
    {
      label: 'How many pigeons',
      submenu: [5, 10, 15, 25].map((n) =>
        radio(String(n), state.pigeonCount === n, () => {
          state.pigeonCount = n;
          send({ type: 'pigeon-count', value: n });
          refreshTray();
        })
      ),
    },
    check('Puffer pigeon (الحمامة التخينة)', state.puffer, (item) => {
      state.puffer = item.checked;
      send({ type: 'puffer', value: item.checked });
      refreshTray();
    }),
    {
      label: 'Theme',
      submenu: [
        radio('Day', state.theme === 'day', () => { state.theme = 'day'; send({ type: 'theme', value: 'day' }); refreshTray(); }),
        radio('Sunset', state.theme === 'sunset', () => { state.theme = 'sunset'; send({ type: 'theme', value: 'sunset' }); refreshTray(); }),
        radio('Night disco', state.theme === 'night', () => { state.theme = 'night'; send({ type: 'theme', value: 'night' }); refreshTray(); }),
      ],
    },
    { type: 'separator' },
    {
      label: 'Battery saver',
      submenu: [
        radio('Off', !state.batterySaver, () => { state.batterySaver = false; send({ type: 'battery-saver', value: false }); refreshTray(); }),
        radio('On', state.batterySaver, () => { state.batterySaver = true; send({ type: 'battery-saver', value: true }); refreshTray(); }),
      ],
    },
    check('Start at login', state.startAtLogin, (item) => {
      state.startAtLogin = item.checked;
      app.setLoginItemSettings({ openAtLogin: item.checked });
      refreshTray();
    }),
    { type: 'separator' },
    {
      label: 'Wallpaper mode',
      submenu: [
        radio('Overlay (فوق النوافذ)', state.wallpaperMode === 'overlay', () => { state.wallpaperMode = 'overlay'; applyWallpaperMode(); refreshTray(); }),
        radio('Wallpaper (ورا النوافذ تقريبًا)', state.wallpaperMode === 'wallpaper', () => { state.wallpaperMode = 'wallpaper'; applyWallpaperMode(); refreshTray(); }),
      ],
    },
    { label: 'Active: PigeonTower', enabled: false },
    { label: 'Pigeon Tower v1.0.0', enabled: false },
    { label: 'Quit', click: () => app.quit() },
  ]);
}

function refreshTray() {
  if (tray) tray.setContextMenu(buildTrayMenu());
}

function createWindow() {
  const display = screen.getPrimaryDisplay();
  const { x, y, width, height } = display.bounds;

  win = new BrowserWindow({
    x, y, width, height,
    transparent: true,
    frame: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    focusable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  win.setAlwaysOnTop(true, 'screen-saver');
  // Click-through: clicks pass to the desktop/apps below,
  // but mousemove is still forwarded so pigeons can flee the cursor.
  win.setIgnoreMouseEvents(true, { forward: true });
  win.loadFile('index.html');
  win.on('closed', () => { win = null; });
}

function createTray() {
  const iconPath = path.join(__dirname, 'assets', 'tray.png');
  let icon = nativeImage.createFromPath(iconPath);
  if (icon.isEmpty()) icon = nativeImage.createFromDataURL('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAACrUlEQVR4nO2YP0gcQRTG3wZDQiBdilS5LgHF+g4LUQsDIeGiYHMoMc0VR5AUFtoEY5MUVx3hCqsEwzXinyMiaHGKSLgrrAQh6bQIIdioIIjFpNp1d53Zmdnd2TfJzK/a29mZfd83b97MHoDFYrH8wwz3jpEk/W+lFUiYfJuQfJskCo6HKz6JCUoM8AtXbUJSUjeAJliFCeFZj5sFwgaQ4iIhxUUtZpMlNo4JQgb4hfNM6BQcR+ReXHgiZU3gGkATLGMCTzw5KhJyVETLLGW7QKfgOCLiadcsRGdXJgu4BjjNiRsiaPdkoQmOMkE2tUWfF8oAv+A0xMsSt8KL9OsSHSxt4U6u6YRn3Mk1MzdXWQ0QwS+YJT7pUZfXP3PHZUgq3s/WwRJVK2oGRJGm+KjxtMuAUv4lAQA4ubid+tgP7l0BAECjs+bp1jIDVIhnjaudAarEs8YX3gazwk3TrFBuQPXTZ+FiNv1m0qxzgA4YbwBKDfg4Nxv4PTP3wbt2t6h6aTD1T+RKY/vGEtMmA8bvL6C8V6td4PeXPt+sX8LK5h3l7xQ2oLW3L5WS7/8sAwDAN/gpGdI1o08vA79VGIKSAT0LrwEA4MWvx9xnVWeBVkvAD014bfeY+fxU/yNuOw2tDHj46rtXpVXsAjS02QW+npdR3ouaARhH3zBMA1Y3dpSnoPuOkWcDaEZoswSwMN4A4RpwenYuNfDbu8PSwWDgGTA1/S6w5rdbLWqHwaEhxSFli1bnAB6sw4xoOw3ja4A1ADsAbIw3wCuCtep84DSWxUlQljhfezyMzwBrAHYA2MQ+CHWvB//FPXxelmrXBaYBvE/UH5VSoEiGn+e164LxS8AagB0ANv/V12AcbAbE7fik3ois6rx2XTA+A6wB2AFgYw3ADgAbawB2ABZk/gIp+NihRV0dRwAAAABJRU5ErkJggg==');
  tray = new Tray(icon.resize({ width: 16, height: 16 }));
  tray.setToolTip('Pigeon Tower — برج الحمام');
  refreshTray();
  tray.on('click', () => tray.popUpContextMenu());
}

ipcMain.on('pigeon-status', (_event, status) => {
  if (status && typeof status.musicStatus === 'string') {
    state.musicStatus = status.musicStatus;
    refreshTray();
  }
});

app.whenReady().then(() => {
  state.startAtLogin = app.getLoginItemSettings().openAtLogin;
  createWindow();
  createTray();
  globalShortcut.register('CommandOrControl+Alt+Q', () => app.quit());
  // Send initial state once the renderer is ready.
  win.webContents.once('did-finish-load', () => {
    send({ type: 'init', value: { ...state } });
  });
});

app.on('window-all-closed', () => app.quit());
app.on('will-quit', () => globalShortcut.unregisterAll());
