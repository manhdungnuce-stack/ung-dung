import sharp from 'sharp';

// Định dạng đầu vào được chấp nhận, xác định theo nội dung file (không theo
// phần mở rộng hay Content-Type do client gửi). SVG cố ý không nằm trong danh sách.
const ALLOWED_FORMATS = new Map([
  ['jpeg', { ext: 'jpg', mime: 'image/jpeg' }],
  ['png', { ext: 'png', mime: 'image/png' }],
  ['gif', { ext: 'gif', mime: 'image/gif' }],
  ['webp', { ext: 'webp', mime: 'image/webp' }],
]);

export class InvalidImageError extends Error {
  constructor(message) {
    super(message);
    this.name = 'InvalidImageError';
  }
}

/**
 * Đọc header của ảnh để xác định định dạng thật và kích thước.
 * Ném InvalidImageError nếu không phải ảnh hợp lệ hoặc định dạng không được hỗ trợ.
 */
export async function inspectImage(buffer, { maxInputPixels }) {
  let meta;
  try {
    meta = await sharp(buffer, { limitInputPixels: maxInputPixels, animated: true }).metadata();
  } catch {
    throw new InvalidImageError('File không phải là ảnh hợp lệ hoặc vượt quá kích thước cho phép.');
  }

  const info = ALLOWED_FORMATS.get(meta.format);
  if (!info) {
    throw new InvalidImageError(
      `Định dạng "${meta.format}" không được hỗ trợ. Chỉ nhận JPEG, PNG, GIF, WebP.`,
    );
  }

  return {
    format: meta.format,
    ext: info.ext,
    mime: info.mime,
    width: meta.width,
    // Với ảnh động, sharp trả về chiều cao của toàn bộ dải khung hình.
    height: meta.pageHeight ?? meta.height,
    animated: (meta.pages ?? 1) > 1,
  };
}

/**
 * Chuyển ảnh sang WebP:
 * - xoay theo EXIF rồi bỏ toàn bộ metadata (mặc định của sharp),
 * - thu nhỏ nếu cạnh dài vượt maxDimension (không phóng to),
 * - PNG dùng lossless (đồ hoạ, logo, ảnh chụp màn hình), còn lại dùng lossy,
 * - GIF/WebP động được giữ nguyên hoạt ảnh.
 */
export async function convertToWebp(buffer, info, { maxInputPixels, maxDimension, webpQuality }) {
  const pipeline = sharp(buffer, {
    limitInputPixels: maxInputPixels,
    animated: info.animated,
  })
    .rotate()
    .resize({
      width: maxDimension,
      height: maxDimension,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .webp(info.format === 'png' ? { lossless: true } : { quality: webpQuality });

  const { data, info: out } = await pipeline.toBuffer({ resolveWithObject: true });
  return {
    buffer: data,
    width: out.width,
    height: out.pageHeight ?? out.height,
    bytes: out.size,
  };
}
