# App desktop Windows (PC Trợ Lý AI)

`apps/desktop` là một vỏ Electron: cài như phần mềm bình thường (có biểu tượng ngoài Desktop
và Start Menu), mở ra là dashboard. Bản chất nó vẫn mở trang dashboard đã deploy trên Vercel.

## Vì sao không chạy cả server trên laptop?

Dashboard cần `DATABASE_URL`, `AUTH_SECRET`, `DEEPSEEK_API_KEY`, `CRON_SECRET`...
Nếu đóng gói server vào `.exe`, các khóa này phải nằm trên ổ cứng laptop, ai có file cài là
lấy được. Vì vậy:

| Nằm ở đâu | Chứa gì |
| --- | --- |
| Vercel (Environment Variables) | Toàn bộ khóa bí mật, như trước đây |
| Laptop: `%APPDATA%\PC Trợ Lý AI\config.json` | Chỉ địa chỉ dashboard (`serverUrl`) |
| Laptop: hồ sơ Electron | Cookie đăng nhập (giống trình duyệt) |

App không có khóa API nào, nên chia sẻ file cài không làm lộ bí mật.

## Cài đặt

1. Deploy dashboard lên Vercel theo `docs/DEPLOY.md` (nếu chưa). Địa chỉ hiện tại: `https://mma-pc-trolyai.vercel.app` (nếu deploy chỗ khác thì dùng địa chỉ đó), ví dụ
   `https://ten-du-an.vercel.app`.
2. Chạy `PCTroLyAI-Setup-<phiên bản>.exe`. File chưa ký số nên Windows SmartScreen có thể báo
   "Windows protected your PC": bấm **More info → Run anyway**.
3. Chọn thư mục cài (mặc định cài cho riêng tài khoản hiện tại, không cần quyền Admin).
4. Mở **PC Trợ Lý AI** từ Desktop. Lần đầu, nhập địa chỉ dashboard rồi bấm **Lưu và mở**.
5. Đăng nhập bằng tài khoản admin như trên web.

Đổi địa chỉ sau này: menu **Ứng dụng → Đổi địa chỉ dashboard…** (bấm `Alt` nếu thanh menu ẩn).
Triển khai hàng loạt: đặt biến môi trường `PCA_DESKTOP_URL=https://...` thì app dùng luôn, bỏ qua bước nhập.

Gỡ cài đặt: **Settings → Apps → PC Trợ Lý AI → Uninstall**.

> App desktop này là để **xem/điều khiển** dashboard. Muốn laptop được **giám sát** thì cài
> agent riêng theo `docs/AGENT-INSTALL.md`.

## Build bộ cài

Build ngoài Google Drive (Drive chèn `desktop.ini` làm hỏng `node_modules`), ví dụ `C:\dev`:

```powershell
git clone https://github.com/MindMachineAi/mma_pc_trolyai.git C:\dev\mma_pc_trolyai
cd C:\dev\mma_pc_trolyai
pnpm install
pnpm --filter desktop dist      # -> apps/desktop/dist/PCTroLyAI-Setup-<version>.exe
```

Chạy thử không cần đóng gói: `pnpm --filter desktop start`.
Đổi phiên bản: sửa `version` trong `apps/desktop/package.json`.

## Bảo mật trong vỏ Electron

- `contextIsolation`, `sandbox`, tắt `nodeIntegration`: trang web không gọi được Node.
- Cầu nối `window.pca` chỉ có trên trang nội bộ (`file://`), trang dashboard không nhận.
- Chỉ đi tới đúng origin đã cấu hình; link khác mở bằng trình duyệt mặc định.
- Chỉ nhận `https://` (riêng `http://localhost` để chạy thử với `pnpm dev`).
