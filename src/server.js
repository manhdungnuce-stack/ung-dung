import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { LocalStorage } from './storage.js';

const config = loadConfig();
const storage = new LocalStorage(config.uploadDir);
const app = createApp({ config, storage });

app.listen(config.port, () => {
  console.log(`Đang chạy tại http://localhost:${config.port} — ảnh lưu ở ${config.uploadDir}`);
});
