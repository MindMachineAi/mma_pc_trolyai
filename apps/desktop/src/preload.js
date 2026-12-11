// Chỉ mở cầu nối cho trang nội bộ (file://). Trang dashboard từ Internet không nhận API nào.
"use strict";

const { contextBridge, ipcRenderer } = require("electron");

if (location.protocol === "file:") {
  contextBridge.exposeInMainWorld("pca", {
    saveServerUrl: (url) => ipcRenderer.invoke("pca:save-server-url", url),
    openDashboard: () => ipcRenderer.invoke("pca:open-dashboard"),
    openSetup: () => ipcRenderer.invoke("pca:open-setup"),
  });
}
