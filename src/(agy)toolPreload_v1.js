// (agy) toolPreload v1 — 계산기·포스트잇·달력 창이 쓰는 최소 API
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('tool', {
  close: () => ipcRenderer.invoke('tool:close'),
  noteGet: () => ipcRenderer.invoke('tool:note:get'),
  noteUpdate: (patch) => ipcRenderer.invoke('tool:note:update', { text: patch?.text, color: patch?.color }),
  noteDelete: () => ipcRenderer.invoke('tool:note:delete'),
  noteNew: () => ipcRenderer.invoke('tool:note:new'),
  calList: (from, to) => ipcRenderer.invoke('tool:cal:list', from, to),
  calAdd: (ev) => ipcRenderer.invoke('tool:cal:add', { date: ev?.date, title: ev?.title, time: ev?.time }),
  calUpdate: (id, ev) => ipcRenderer.invoke('tool:cal:update', id, { date: ev?.date, title: ev?.title, time: ev?.time }),
  launchList: () => ipcRenderer.invoke('tool:launch:list'),
  launchRun: (id) => ipcRenderer.invoke('tool:launch:run', id),
  launchRemove: (id) => ipcRenderer.invoke('tool:launch:remove', id),
  launchAddSite: (s) => ipcRenderer.invoke('tool:launch:addsite', { title: s?.title, url: s?.url }),
  launchAddApp: () => ipcRenderer.invoke('tool:launch:addapp'),
  calRemove: (id) => ipcRenderer.invoke('tool:cal:remove', id),
});
