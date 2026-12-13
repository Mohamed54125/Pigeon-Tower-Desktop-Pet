const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pigeonAPI', {
  isElectron: true,
  onCommand: (callback) => {
    ipcRenderer.on('pigeon-command', (_event, command) => callback(command));
  },
  sendStatus: (status) => ipcRenderer.send('pigeon-status', status),
});
