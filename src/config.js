import path from 'node:path';

const int = (value, fallback) => {
  const n = Number.parseInt(value ?? '', 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

export function loadConfig(env = process.env) {
  return {
    port: int(env.PORT, 3000),
    // Thư mục gốc chứa ảnh gốc và ảnh WebP.
    uploadDir: path.resolve(env.UPLOAD_DIR ?? 'uploads'),
    // Dung lượng tối đa của một file tải lên (byte).
    maxFileBytes: int(env.MAX_FILE_BYTES, 10 * 1024 * 1024),
    // Tổng số pixel tối đa của ảnh đầu vào, chặn "bom giải nén".
    maxInputPixels: int(env.MAX_INPUT_PIXELS, 50_000_000),
    // Cạnh dài nhất của ảnh WebP đầu ra; ảnh lớn hơn sẽ bị thu nhỏ.
    maxDimension: int(env.MAX_DIMENSION, 4096),
    // Chất lượng WebP lossy (1-100) cho ảnh chụp.
    webpQuality: Math.min(int(env.WEBP_QUALITY, 80), 100),
  };
}
