import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import sharp from 'sharp';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { LocalStorage } from '../src/storage.js';

let server;
let baseUrl;
let uploadDir;
const silent = { error() {} };

const makeImage = (format, { width = 64, height = 48, alpha = false } = {}) =>
  sharp({
    create: {
      width,
      height,
      channels: alpha ? 4 : 3,
      background: alpha ? { r: 200, g: 30, b: 30, alpha: 0.5 } : { r: 200, g: 30, b: 30 },
    },
  })
    .toFormat(format)
    .toBuffer();

async function post(buffer, { field = 'image', filename = 'a.bin', type = 'application/octet-stream' } = {}) {
  const form = new FormData();
  form.append(field, new Blob([buffer], { type }), filename);
  const res = await fetch(`${baseUrl}/upload`, { method: 'POST', body: form });
  return { status: res.status, body: await res.json() };
}

before(async () => {
  uploadDir = await fs.mkdtemp(path.join(os.tmpdir(), 'upload-test-'));
  const config = {
    ...loadConfig({}),
    uploadDir,
    maxFileBytes: 200 * 1024,
    maxDimension: 100,
  };
  const app = createApp({
    config,
    storage: new LocalStorage(uploadDir),
    logger: silent,
    frontendDir: path.resolve(import.meta.dirname, '..'),
  });
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await fs.rm(uploadDir, { recursive: true, force: true });
});

test('JPEG được chuyển sang WebP và giữ ảnh gốc', async () => {
  const { status, body } = await post(await makeImage('jpeg'));
  assert.equal(status, 201);
  assert.equal(body.original.format, 'jpeg');
  assert.match(body.original.url, /^\/images\/original\/.+\.jpg$/);
  assert.match(body.webp.url, /^\/images\/webp\/.+\.webp$/);

  const res = await fetch(baseUrl + body.webp.url);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'image/webp');
  const meta = await sharp(Buffer.from(await res.arrayBuffer())).metadata();
  assert.equal(meta.format, 'webp');
  assert.equal(meta.width, 64);
  assert.equal(meta.height, 48);

  assert.equal((await fetch(baseUrl + body.original.url)).status, 200);
});

test('PNG có alpha vẫn giữ kênh alpha', async () => {
  const { status, body } = await post(await makeImage('png', { alpha: true }));
  assert.equal(status, 201);
  const file = await fs.readFile(path.join(uploadDir, 'webp', `${body.id}.webp`));
  assert.equal((await sharp(file).metadata()).hasAlpha, true);
});

test('Định dạng xác định theo nội dung, không theo tên file', async () => {
  const { status, body } = await post(await makeImage('png'), {
    filename: 'gia-mao.jpg',
    type: 'image/jpeg',
  });
  assert.equal(status, 201);
  assert.equal(body.original.format, 'png');
  assert.match(body.original.url, /\.png$/);
});

test('Ảnh lớn hơn maxDimension bị thu nhỏ, giữ tỉ lệ', async () => {
  const { body } = await post(await makeImage('jpeg', { width: 400, height: 200 }));
  assert.equal(body.webp.width, 100);
  assert.equal(body.webp.height, 50);
  assert.equal(body.original.width, 400);
});

test('Ảnh được xoay theo EXIF', async () => {
  const rotated = await sharp(await makeImage('jpeg', { width: 60, height: 20 }))
    .withMetadata({ orientation: 6 })
    .toBuffer();
  const { body } = await post(rotated);
  assert.equal(body.webp.width, 20);
  assert.equal(body.webp.height, 60);
});

test('GIF động thành WebP động', async () => {
  const frame = (r) =>
    sharp({ create: { width: 16, height: 16, channels: 3, background: { r, g: 0, b: 0 } } })
      .png()
      .toBuffer();
  const gif = await sharp([await frame(255), await frame(0)], { join: { animated: true } })
    .gif()
    .toBuffer();
  const { status, body } = await post(gif);
  assert.equal(status, 201);
  const file = await fs.readFile(path.join(uploadDir, 'webp', `${body.id}.webp`));
  const meta = await sharp(file, { animated: true }).metadata();
  assert.equal(meta.pages, 2);
  assert.equal(body.webp.height, 16);
});

test('File không phải ảnh bị từ chối với 415', async () => {
  const { status, body } = await post(Buffer.from('không phải ảnh'), { filename: 'x.jpg' });
  assert.equal(status, 415);
  assert.ok(body.error);
});

test('SVG bị từ chối với 415', async () => {
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>');
  assert.equal((await post(svg, { filename: 'x.svg' })).status, 415);
});

test('File quá lớn bị từ chối với 413', async () => {
  assert.equal((await post(Buffer.alloc(300 * 1024))).status, 413);
});

test('Thiếu trường image trả về 400', async () => {
  assert.equal((await post(await makeImage('jpeg'), { field: 'khac' })).status, 400);
});

test('Lỗi chuyển đổi vẫn giữ ảnh gốc và trả webp = null', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'upload-fail-'));
  const storage = new LocalStorage(dir);
  const save = storage.save.bind(storage);
  storage.save = (key, ...rest) =>
    key.startsWith('webp/') ? Promise.reject(new Error('hỏng')) : save(key, ...rest);
  const app = createApp({ config: { ...loadConfig({}), uploadDir: dir }, storage, logger: silent });
  const srv = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  try {
    const form = new FormData();
    form.append('image', new Blob([await makeImage('jpeg')]), 'a.jpg');
    const res = await fetch(`http://127.0.0.1:${srv.address().port}/upload`, {
      method: 'POST',
      body: form,
    });
    const body = await res.json();
    assert.equal(res.status, 201);
    assert.equal(body.webp, null);
    await fs.access(path.join(dir, 'original', `${body.id}.jpg`));
  } finally {
    await new Promise((resolve) => srv.close(resolve));
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('Giao diện được phục vụ, mã nguồn thì không', async () => {
  const home = await fetch(`${baseUrl}/`);
  assert.equal(home.status, 200);
  assert.match(await home.text(), /id="upload-form"/);
  for (const file of ['styles.css', 'theme.js', 'upload.js']) {
    assert.equal((await fetch(`${baseUrl}/${file}`)).status, 200, file);
  }
  for (const file of ['package.json', 'src/app.js', '.gitignore']) {
    assert.equal((await fetch(`${baseUrl}/${file}`)).status, 404, file);
  }
});
