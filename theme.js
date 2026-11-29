// Nút chuyển chế độ sáng/tối.
// Chủ đề ban đầu được đặt bởi đoạn script trong <head> của index.html.
(function () {
  var root = document.documentElement;
  var button = document.getElementById('theme-toggle');
  if (!button) return;
  var label = button.querySelector('.theme-toggle-label');

  function hasSavedChoice() {
    try {
      var saved = localStorage.getItem('theme');
      return saved === 'light' || saved === 'dark';
    } catch (e) {
      return false;
    }
  }

  function apply(theme) {
    root.setAttribute('data-theme', theme);
    var isDark = theme === 'dark';
    button.setAttribute('aria-pressed', String(isDark));
    // Nhãn nói rõ bấm vào sẽ chuyển sang chế độ nào
    label.textContent = isDark ? 'Chế độ sáng' : 'Chế độ tối';
  }

  apply(root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');

  button.addEventListener('click', function () {
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    apply(next);
    try { localStorage.setItem('theme', next); } catch (e) {}
  });

  // Nếu người dùng chưa tự chọn, đi theo cài đặt của hệ điều hành
  if (window.matchMedia) {
    var media = window.matchMedia('(prefers-color-scheme: dark)');
    var onChange = function (event) {
      if (!hasSavedChoice()) apply(event.matches ? 'dark' : 'light');
    };
    if (media.addEventListener) media.addEventListener('change', onChange);
    else if (media.addListener) media.addListener(onChange);
  }
})();
