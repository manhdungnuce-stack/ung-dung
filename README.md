# ung-dung

Dịch vụ tải ảnh lên, tự động chuyển sang WebP và giữ lại ảnh gốc.

## Chạy

Yêu cầu Node.js 20 trở lên.

```bash
npm install
npm start
```

Tải thử một ảnh:

```bash
curl -F "image=@anh.jpg" http://localhost:3000/upload
```

Kết quả:

```json
{
  "id": "…",
  "original": { "url": "/images/original/….jpg", "format": "jpeg", "bytes": 123456, "width": 3000, "height": 2000 },
  "webp": { "url": "/images/webp/….webp", "bytes": 45678, "width": 3000, "height": 2000 }
}
```

`webp` là `null` nếu bước chuyển đổi lỗi; ảnh gốc vẫn được lưu.

## Quy trình

1. Nhận file ở trường `image` (multipart), giới hạn dung lượng.
2. Xác định định dạng theo nội dung file. Chỉ nhận JPEG, PNG, GIF, WebP.
3. Lưu ảnh gốc vào `uploads/original/`.
4. Chuyển sang WebP: xoay theo EXIF, bỏ metadata, thu nhỏ nếu quá lớn. PNG dùng
   lossless, các định dạng khác dùng lossy. GIF động thành WebP động.
5. Lưu WebP vào `uploads/webp/`.

Mã lỗi: `400` thiếu file, `413` file quá lớn, `415` không phải ảnh được hỗ trợ.

## Cấu hình (biến môi trường)

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `PORT` | `3000` | Cổng HTTP |
| `UPLOAD_DIR` | `uploads` | Thư mục lưu ảnh |
| `MAX_FILE_BYTES` | `10485760` | Dung lượng tối đa mỗi file |
| `MAX_INPUT_PIXELS` | `50000000` | Tổng số pixel tối đa của ảnh đầu vào |
| `MAX_DIMENSION` | `4096` | Cạnh dài nhất của ảnh WebP |
| `WEBP_QUALITY` | `80` | Chất lượng WebP lossy |

## Đổi nơi lưu trữ

`src/storage.js` lưu trên đĩa cục bộ. Để dùng S3 hoặc dịch vụ khác, viết một lớp
có `save(key, buffer, contentType)` và `remove(key)` rồi truyền vào `createApp`.

## Kiểm thử

```bash
npm test
```
