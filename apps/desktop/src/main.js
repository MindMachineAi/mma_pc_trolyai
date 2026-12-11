// PC Trợ Lý AI — vỏ desktop (Electron).
//
// App này KHÔNG chứa khóa bí mật nào (DATABASE_URL, AUTH_SECRET, DEEPSEEK_API_KEY...).
// Nó chỉ mở dashboard đã deploy (Vercel). Mọi bí mật nằm ở biến môi trường trên Vercel.
// Trên máy chỉ lưu: địa chỉ dashboard (config.json) và cookie đăng nhập (giống trình duyệt).
"use strict";

const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require("electron");
const fs = require("node:fs");
const path = require("node:path");

const CONFIG_FILE = () => path.join(app.getPath("userData"), "config.json");

// ---------- cấu hình ----------

function readConfig() {
  try {
    return JSON.parse(fs.readFileSync(CONFIG_FILE(), "utf8"));
  } catch {
    return {};
  }
}

function writeConfig(cfg) {
  fs.mkdirSync(path.dirname(CONFIG_FILE()), { recursive: true });
  fs.writeFileSync(CONFIG_FILE(), JSON.stringify(cfg, null, 2), "utf8");
}

// Chỉ nhận https://… (cho phép http://localhost để chạy thử với `pnpm dev`).
function normalizeServerUrl(input) {
  let raw = String(input || "").trim();
  if (!raw) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(raw)) raw = "https://" + raw;
  let u;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
  if (u.protocol !== "https:" && !(u.protocol === "http:" && isLocal)) return null;
  if (u.username || u.password) return null;
  return u.origin;
}

function serverUrl() {
  // Biến môi trường PCA_DESKTOP_URL (nếu có) được ưu tiên — tiện khi triển khai hàng loạt.
  return normalizeServerUrl(process.env.PCA_DESKTOP_URL) || normalizeServerUrl(readConfig().serverUrl);
}

// ---------- cửa sổ ----------

let win = null;

function page(name) {
  return path.join(__dirname, "pages", name);
}

function showSetup() {
  win.loadFile(page("setup.html"), { query: { current: serverUrl() || "" } }).catch(() => {});
}

function showDashboard() {
  const url = serverUrl();
  if (!url) return showSetup();
  // Lỗi tải được xử lý ở "did-fail-load" (trang offline), nên bỏ qua promise bị reject.
  win.loadURL(url + "/dashboard").catch(() => {});
}

function isAllowed(target) {
  const origin = serverUrl();
  try {
    const u = new URL(target);
    if (u.protocol === "file:") return true; // trang nội bộ (setup/offline)
    return origin !== null && u.origin === origin;
  } catch {
    return false;
  }
}

function openExternalSafe(target) {
  try {
    const u = new URL(target);
    if (u.protocol === "https:" || u.protocol === "http:") shell.openExternal(u.href);
  } catch {
    /* bỏ qua URL lỗi */
  }
}

function createWindow() {
  win = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: "#070b14",
    title: "PC Trợ Lý AI",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: false,
      spellcheck: false,
    },
  });

  // Link ra ngoài (tài liệu, GitHub...) mở bằng trình duyệt mặc định, không mở trong app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (!isAllowed(url)) openExternalSafe(url);
    else win.loadURL(url).catch(() => {});
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (event, url) => {
    if (!isAllowed(url)) {
      event.preventDefault();
      openExternalSafe(url);
    }
  });

  // Mất mạng / sai địa chỉ → trang báo lỗi tiếng Việt.
  win.webContents.on("did-fail-load", (_e, code, desc, url, isMainFrame) => {
    if (!isMainFrame || code === -3 /* ABORTED */ || String(url).startsWith("file:")) return;
    // Hoãn một nhịp: nạp trang mới ngay trong sự kiện lỗi dễ bị Chromium ghi đè.
    setTimeout(() => {
      win.loadFile(page("offline.html"), { query: { url: url || "", err: desc || String(code) } }).catch(() => {});
    }, 0);
  });

  serverUrl() ? showDashboard() : showSetup();
}

function buildMenu() {
  const template = [
    {
      label: "Ứng dụng",
      submenu: [
        { label: "Về trang tổng quan", accelerator: "Ctrl+H", click: () => showDashboard() },
        { label: "Đổi địa chỉ dashboard…", click: () => showSetup() },
        { type: "separator" },
        { label: "Thoát", role: "quit" },
      ],
    },
    {
      label: "Xem",
      submenu: [
        { label: "Tải lại", role: "reload" },
        { label: "Phóng to", role: "zoomIn" },
        { label: "Thu nhỏ", role: "zoomOut" },
        { label: "Cỡ mặc định", role: "resetZoom" },
        { type: "separator" },
        { label: "Toàn màn hình", role: "togglefullscreen" },
        { label: "Công cụ nhà phát triển", role: "toggleDevTools" },
      ],
    },
    {
      label: "Trợ giúp",
      submenu: [
        {
          label: "Giới thiệu",
          click: () =>
            dialog.showMessageBox(win, {
              type: "info",
              title: "PC Trợ Lý AI",
              message: `PC Trợ Lý AI ${app.getVersion()}`,
              detail: `Dashboard: ${serverUrl() || "(chưa cấu hình)"}\nCấu hình: ${CONFIG_FILE()}`,
            }),
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// ---------- IPC (chỉ trang setup nội bộ được gọi) ----------

function fromInternalPage(event) {
  return event.senderFrame && event.senderFrame.url.startsWith("file:");
}

ipcMain.handle("pca:save-server-url", (event, input) => {
  if (!fromInternalPage(event)) return { ok: false, error: "Không được phép." };
  const url = normalizeServerUrl(input);
  if (!url) {
    return { ok: false, error: "Địa chỉ không hợp lệ. Cần dạng https://ten-du-an.vercel.app" };
  }
  writeConfig({ ...readConfig(), serverUrl: url });
  showDashboard();
  return { ok: true };
});

ipcMain.handle("pca:open-dashboard", (event) => {
  if (!fromInternalPage(event)) return;
  showDashboard();
});

ipcMain.handle("pca:open-setup", (event) => {
  if (!fromInternalPage(event)) return;
  showSetup();
});

// ---------- vòng đời ----------

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });

  app.whenReady().then(() => {
    buildMenu();
    createWindow();
  });

  app.on("window-all-closed", () => app.quit());
}
