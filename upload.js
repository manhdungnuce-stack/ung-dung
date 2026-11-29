// Biểu mẫu tải ảnh: gửi ảnh lên POST /upload và hiển thị bản WebP trả về.
(function () {
  var form = document.getElementById('upload-form');
  if (!form) return;
  var input = document.getElementById('upload-input');
  var submit = document.getElementById('upload-submit');
  var status = document.getElementById('upload-status');
  var result = document.getElementById('upload-result');
  var preview = document.getElementById('upload-preview');

  function formatBytes(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  }

  function setStatus(text, isError) {
    status.textContent = text;
    status.classList.toggle('is-error', Boolean(isError));
  }

  // Điền một dòng "định dạng · kích thước · dung lượng" kèm liên kết mở ảnh.
  function describe(id, item, formatName) {
    var cell = document.getElementById(id);
    cell.textContent = '';
    var link = document.createElement('a');
    link.href = item.url;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = formatName;
    cell.appendChild(link);
    cell.appendChild(
      document.createTextNode(' · ' + item.width + '×' + item.height + ' · ' + formatBytes(item.bytes))
    );
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    var file = input.files && input.files[0];
    if (!file) {
      setStatus('Hãy chọn một ảnh trước.', true);
      return;
    }

    var data = new FormData();
    data.append('image', file);
    submit.disabled = true;
    result.hidden = true;
    setStatus('Đang tải lên…');

    fetch('upload', { method: 'POST', body: data })
      .then(function (res) {
        return res.json().then(
          function (body) { return { ok: res.ok, body: body }; },
          function () { return { ok: false, body: {} }; }
        );
      })
      .then(function (reply) {
        if (!reply.ok) {
          setStatus(reply.body.error || 'Máy chủ không nhận ảnh này.', true);
          return;
        }
        var body = reply.body;
        describe('upload-original', body.original, body.original.format.toUpperCase());
        var saving = document.getElementById('upload-saving');
        if (body.webp) {
          describe('upload-webp', body.webp, 'WEBP');
          var percent = Math.round((1 - body.webp.bytes / body.original.bytes) * 100);
          saving.textContent = percent > 0 ? percent + '%' : 'Không giảm được dung lượng';
          preview.src = body.webp.url;
          setStatus('Đã tải lên và chuyển sang WebP.');
        } else {
          document.getElementById('upload-webp').textContent = 'Chưa tạo được';
          saving.textContent = '—';
          preview.src = body.original.url;
          setStatus('Đã lưu ảnh gốc, nhưng chưa chuyển được sang WebP.', true);
        }
        result.hidden = false;
        form.reset();
      })
      .catch(function () {
        setStatus('Không kết nối được máy chủ. Hãy chạy ứng dụng bằng "npm start".', true);
      })
      .then(function () {
        submit.disabled = false;
      });
  });
})();
