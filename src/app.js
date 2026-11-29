import { randomUUID } from 'node:crypto';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import { convertToWebp, inspectImage, InvalidImageError } from './imageProcessor.js';

// Chỉ những file này của giao diện được phục vụ. Giao diện nằm ở thư mục gốc
// của repo, nên không phục vụ cả thư mục để tránh lộ mã nguồn và cấu hình.
const FRONTEND_FILES = ['index.html', 'styles.css', 'theme.js', 'upload.js'];

export function createApp({ config, storage, logger = console, frontendDir = null }) {
  const app = express();

  if (frontendDir) {
    const send = (file) => (req, res) => res.sendFile(path.join(frontendDir, file));
    app.get('/', send('index.html'));
    for (const file of FRONTEND_FILES) app.get(`/${file}`, send(file));
  }

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: config.maxFileBytes, files: 1 },
  });

  // Quy trình: nhận file -> kiểm tra -> lưu ảnh gốc -> chuyển WebP -> lưu WebP.
  app.post('/upload', upload.single('image'), async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: 'Thiếu file trong trường "image".' });
    }

    const info = await inspectImage(req.file.buffer, config);
    const id = randomUUID();

    const original = await storage.save(`original/${id}.${info.ext}`, req.file.buffer, info.mime);

    // Lỗi chuyển đổi không làm hỏng lượt tải lên: ảnh gốc vẫn được giữ,
    // trường `webp` trả về null để phía gọi biết và có thể chạy bù sau.
    let webp = null;
    try {
      const converted = await convertToWebp(req.file.buffer, info, config);
      const saved = await storage.save(`webp/${id}.webp`, converted.buffer, 'image/webp');
      webp = {
        url: saved.url,
        bytes: converted.bytes,
        width: converted.width,
        height: converted.height,
      };
    } catch (err) {
      logger.error(`Chuyển WebP thất bại cho ảnh ${id}:`, err);
    }

    res.status(201).json({
      id,
      original: {
        url: original.url,
        format: info.format,
        bytes: req.file.size,
        width: info.width,
        height: info.height,
      },
      webp,
    });
  });

  if (storage.rootDir) {
    app.use(
      storage.publicPath,
      express.static(storage.rootDir, { immutable: true, maxAge: '1y', index: false }),
    );
  }

  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err instanceof InvalidImageError) {
      return res.status(415).json({ error: err.message });
    }
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res
          .status(413)
          .json({ error: `File vượt quá ${config.maxFileBytes} byte.` });
      }
      return res.status(400).json({ error: `Yêu cầu tải lên không hợp lệ (${err.code}).` });
    }
    logger.error(err);
    res.status(500).json({ error: 'Lỗi máy chủ.' });
  });

  return app;
}
