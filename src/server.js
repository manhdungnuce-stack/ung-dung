import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { LocalStorage } from './storage.js';

const config = loadConfig();
const storage = new LocalStorage(config.uploadDir);
const frontendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const app = createApp({ config, storage, frontendDir });

app.listen(config.port, () => {
  console.log(`Đang chạy tại http://localhost:${config.port} — ảnh lưu ở ${config.uploadDir}`);
});
