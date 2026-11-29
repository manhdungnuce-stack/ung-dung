import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Lưu file trên đĩa cục bộ. Muốn chuyển sang S3 hay dịch vụ khác, viết một lớp
 * có cùng hai phương thức `save(key, buffer, contentType)` và `remove(key)`
 * rồi truyền vào `createApp`.
 */
export class LocalStorage {
  constructor(rootDir, publicPath = '/images') {
    this.rootDir = rootDir;
    this.publicPath = publicPath;
  }

  async save(key, buffer) {
    const target = path.join(this.rootDir, key);
    await fs.mkdir(path.dirname(target), { recursive: true });
    // Ghi ra file tạm rồi đổi tên để không bao giờ phục vụ file ghi dở.
    const tmp = `${target}.${process.pid}.tmp`;
    await fs.writeFile(tmp, buffer);
    await fs.rename(tmp, target);
    return { key, url: `${this.publicPath}/${key}` };
  }

  async remove(key) {
    await fs.rm(path.join(this.rootDir, key), { force: true });
  }
}
