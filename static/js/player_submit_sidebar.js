/* =========================================================================
 * player_submit_sidebar.js
 *  Mục tiêu:
 *   - THÊM một sidebar Submit vào trang player.html (không sửa code cũ).
 *   - Theo dõi video: suy ra vcode, thời gian, gọi /lookup_frame để lấy n & frame_idx.
 *   - Cho phép Add nhanh mục hiện tại vào danh sách; lưu/khôi phục LocalStorage.
 *   - Xuất CSV: gọi lại các API /export/kis | /export/qa | /export/trake (giữ nguyên backend).
 * ========================================================================= */

/* -------------------------------------------------------------------------
 * (A) LẤY CÁC PHẦN TỬ DOM CỦA SIDEBAR
 * ------------------------------------------------------------------------- */
const pssSidebar       = document.getElementById('submit-sidebar'); // khung sidebar
const btnOpenSidebar   = document.getElementById('open-submit-sidebar'); // nút nổi
const btnCloseSidebar  = document.getElementById('close-submit-sidebar'); // nút đóng

const selMode          = document.getElementById('pss-mode');       // select mode
const vcodeEl          = document.getElementById('pss-vcode');      // hiển thị vcode
const nEl              = document.getElementById('pss-n');          // hiển thị n
const frameIdxEl       = document.getElementById('pss-frameidx');   // hiển thị frame_idx
const timeEl           = document.getElementById('pss-time');       // hiển thị time

const btnAddCurrent    = document.getElementById('pss-add-current'); // nút add
const addedCountEl     = document.getElementById('pss-added-count'); // đếm số đã thêm
const listWrap         = document.getElementById('pss-list');        // danh sách item

const btnExport        = document.getElementById('pss-export');      // export CSV
const btnHelp          = document.getElementById('pss-help');        // gợi ý tên file
const btnClear         = document.getElementById('pss-clear');       // xoá tất cả
const btnSave          = document.getElementById('pss-save');        // lưu local
const btnLoad          = document.getElementById('pss-load');        // tải local

/* -------------------------------------------------------------------------
 * (B) TRẠNG THÁI NỘI BỘ — Lưu danh sách đã add; và cache frame hiện tại
 * ------------------------------------------------------------------------- */
const PSS_LS_KEY = 'player_submit_sidebar_items'; // key LocalStorage
let items = [];           // mảng các mục đã add
let current = {           // frame hiện tại (cập nhật theo video)
  vcode: null,
  n: null,
  frame_idx: null,
  time: null
};

/* -------------------------------------------------------------------------
 * (C) TIỆN ÍCH: TÌM <video> trên trang & rút vcode từ URL
 * - Không sửa phần player cũ; chỉ "đọc" thông tin hiện có.
 * ------------------------------------------------------------------------- */

/** Tìm thẻ video chính (giả định chỉ có 1 cái) */
function getVideoEl() {
  // Ưu tiên thẻ có id 'video' hoặc 'player', fallback thẻ <video> đầu tiên
  return document.getElementById('video') ||
         document.getElementById('player') ||
         document.querySelector('video');
}

/** Thử lấy vcode từ query URL: ?vcode=L21_V001 ... */
function getVcodeFromURL() {
  const params = new URLSearchParams(window.location.search);
  const q = params.get('vcode') || params.get('code') || params.get('video');
  return q ? q.trim() : null;
}

/* -------------------------------------------------------------------------
 * (D) GỌI API /lookup_frame để suy ra n & frame_idx theo currentTime
 * - API đã có trong backend theo ghi nhớ; chỉ gọi GET để lấy JSON.
 * ------------------------------------------------------------------------- */

/** Gọi lookup_frame: trả về { ok, matched: { n, frame_idx, pts_time, fps, ... } } */
async function lookupFrame(vcode, time) {
  try {
    const url = `/lookup_frame?vcode=${encodeURIComponent(vcode)}&time=${encodeURIComponent(time)}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    // Kỳ vọng data.ok=true và data.matched có n, frame_idx, pts_time
    return data;
  } catch (err) {
    console.error('[pss] lookupFrame error:', err);
    return { ok: false };
  }
}

/* -------------------------------------------------------------------------
 * (E) CẬP NHẬT PANEL THEO VIDEO TIME
 * - Gọi khi video pause/timeupdate; chỉ update UI nếu vcode hợp lệ.
 * ------------------------------------------------------------------------- */
async function refreshCurrentByVideo() {
  const video = getVideoEl();
  if (!video) return;

  // Lấy vcode theo URL
  const vcode = getVcodeFromURL();
  if (!vcode) return;

  // Thời gian hiện tại (giây, làm tròn 3 số lẻ cho đẹp)
  const t = Number.isFinite(video.currentTime) ? Number(video.currentTime.toFixed(3)) : 0;

  // Gọi backend để lấy n & frame_idx gần nhất
  const ans = await lookupFrame(vcode, t);
  if (ans && ans.ok && ans.matched) {
    // Cập nhật state hiện tại
    current.vcode = vcode;
    current.n = ans.matched.n;
    current.frame_idx = ans.matched.frame_idx;
    current.time = t;

    // Bơm vào UI
    vcodeEl.textContent    = vcode;
    nEl.textContent        = String(current.n);
    frameIdxEl.textContent = String(current.frame_idx);
    timeEl.textContent     = String(t);
  }
}

/* -------------------------------------------------------------------------
 * (F) QUẢN LÝ DANH SÁCH ITEMS (render/add/remove/save/load)
 * ------------------------------------------------------------------------- */

/** Render toàn bộ items ra danh sách */
function renderList() {
  listWrap.innerHTML = '';
  items.forEach((it, idx) => {
    // Mỗi item hiển thị thông tin cơ bản + nút xoá
    const row = document.createElement('div');
    row.className = 'pss-item';

    // Khối text: hiển thị khác nhau tuỳ mode
    const text = document.createElement('div');
    text.className = 'pss-item-text';

    // Định dạng mô tả gọn: [MODE] VCODE n=... frame_idx=... t=...
    text.textContent = `[${it.mode.toUpperCase()}] ${it.vcode}  n=${it.n}  frame_idx=${it.frame_idx}  t=${it.time}s`;
    row.appendChild(text);

    // Nút xoá
    const del = document.createElement('button');
    del.className = 'pss-icon-btn';
    del.title = 'Xoá mục này';
    del.textContent = '✖';
    del.addEventListener('click', () => {
      items.splice(idx, 1);
      updateAddedCount();
      renderList();
    });
    row.appendChild(del);

    listWrap.appendChild(row);
  });
}

/** Cập nhật bộ đếm số đã thêm */
function updateAddedCount() {
  addedCountEl.textContent = `${items.length} added`;
}

/** Thêm 1 mục từ current + mode */
function addCurrentItem() {
  if (!current.vcode || current.n == null || current.frame_idx == null) return;
  const mode = (selMode.value || 'kis').toLowerCase();

  items.push({
    mode,
    vcode: current.vcode,
    n: current.n,
    frame_idx: current.frame_idx,
    time: current.time
  });

  updateAddedCount();
  renderList();
}

/** Lưu vào LocalStorage */
function saveLocal() {
  try {
    localStorage.setItem(PSS_LS_KEY, JSON.stringify(items));
  } catch (e) {
    console.warn('[pss] save local failed:', e);
  }
}

/** Tải từ LocalStorage */
function loadLocal() {
  try {
    const raw = localStorage.getItem(PSS_LS_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        items = arr;
        updateAddedCount();
        renderList();
      }
    }
  } catch (e) {
    console.warn('[pss] load local failed:', e);
  }
}

/** Xoá tất cả */
function clearAll() {
  items = [];
  updateAddedCount();
  renderList();
}

/* -------------------------------------------------------------------------
 * (G) EXPORT CSV — gọi API hiện có theo mode
 *  - KIS: gọi /export/kis, backend sẽ pad đủ 100 dòng (như mô tả bạn đã dùng).
 *  - Q&A:  /export/qa
 *  - TRAKE:/export/trake
 *  (Giữ nguyên route backend cũ; không thay đổi tham số đang dùng)
 * ------------------------------------------------------------------------- */

/** Tạo payload phù hợp cho từng mode (giữ format tối thiểu từ items) */
function buildPayloadForMode(mode) {
  // Ở đây mình gửi danh sách [ { vcode, n, frame_idx, time } ... ].
  // Backend của bạn có thể đang kỳ vọng cấu trúc riêng; nếu cần map khác,
  // mình sẽ *hỏi lại trước khi sửa đổi*. Trước mắt chỉ ADD case tối thiểu.
  const rows = items.filter(it => it.mode === mode).map(it => ({
    vcode: it.vcode,
    n: it.n,
    frame_idx: it.frame_idx,
    time: it.time
  }));
  return { rows };
}

/** Tải file từ response blob (mở download ngay) */
async function downloadBlobAs(res, fallbackName) {
  const blob = await res.blob();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = (res.headers.get('X-Filename') || fallbackName || 'export.csv');
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(a.href);
}

/** Gọi API theo mode đã chọn */
async function doExport() {
  const mode = (selMode.value || 'kis').toLowerCase();
  const urlMap = {
    kis:   '/export/kis',
    qa:    '/export/qa',
    trake: '/export/trake'
  };
  const endpoint = urlMap[mode];
  if (!endpoint) return;

  const payload = buildPayloadForMode(mode);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      alert(`Export thất bại (${res.status}).`);
      return;
    }
    await downloadBlobAs(res, `${mode}.csv`);
    // Sau khi tải: giữ nguyên items, KHÔNG xoá (tránh mất dữ liệu khi chưa chắc)
    // Nếu muốn tự xoá sau export, mình sẽ HỎI TRƯỚC khi sửa.
  } catch (err) {
    console.error('[pss] export error:', err);
    alert('Có lỗi khi export.');
  }
}

/* -------------------------------------------------------------------------
 * (H) GỢI Ý TÊN FILE NHANH CHO "ADD FILE" (nếu cần)
 * - Ở đây chỉ hiện alert gợi ý; nếu bạn có form Add File riêng,
 *   mình có thể BỔ SUNG hook mà không đụng vào form cũ.
 * ------------------------------------------------------------------------- */
function showNameHints() {
  const hints = [
    'query-1-kis.csv',
    'query-2-qa.csv',
    'query-3-trake.csv'
  ];
  alert('Gợi ý đặt tên:\n- ' + hints.join('\n- '));
}

/* -------------------------------------------------------------------------
 * (I) SỰ KIỆN: mở/đóng sidebar + theo dõi video (pause/timeupdate)
 * ------------------------------------------------------------------------- */

// Toggle mở/đóng
btnOpenSidebar?.addEventListener('click', () => {
  pssSidebar.classList.add('pss-open');
  pssSidebar.setAttribute('aria-hidden', 'false');
  // Lúc mở, ta cập nhật ngay thông tin frame hiện tại
  refreshCurrentByVideo();
});

btnCloseSidebar?.addEventListener('click', () => {
  pssSidebar.classList.remove('pss-open');
  pssSidebar.setAttribute('aria-hidden', 'true');
});

// Add current
btnAddCurrent?.addEventListener('click', addCurrentItem);

// Export
btnExport?.addEventListener('click', doExport);

// Help gợi ý tên
btnHelp?.addEventListener('click', showNameHints);

// Lưu / tải / xoá
btnSave?.addEventListener('click', saveLocal);
btnLoad?.addEventListener('click', loadLocal);
btnClear?.addEventListener('click', clearAll);

/* Theo dõi video:
 * - Khi pause: cập nhật frame hiện tại (chuẩn xác tại thời điểm dừng).
 * - Khi timeupdate: ta có thể cập nhật định kỳ, nhưng để nhẹ nhàng, chỉ làm khi sidebar đang mở.
 */
(function initVideoWatch() {
  const video = getVideoEl();
  if (!video) return;

  // Khi pause => cập nhật chính xác
  video.addEventListener('pause', () => {
    // Chỉ refresh nếu sidebar đang mở, tránh gọi API không cần thiết
    if (pssSidebar.classList.contains('pss-open')) refreshCurrentByVideo();
  });

  // Khi đang chạy => thỉnh thoảng cập nhật (mỗi ~1s) nếu sidebar mở
  let lastUpdate = 0;
  video.addEventListener('timeupdate', () => {
    if (!pssSidebar.classList.contains('pss-open')) return;
    const t = video.currentTime || 0;
    // chỉ gọi nếu cách lần trước > 1.0s để tiết kiệm
    if (t - lastUpdate > 1.0) {
      lastUpdate = t;
      refreshCurrentByVideo();
    }
  });
})();

/* -------------------------------------------------------------------------
 * (J) KHỞI TẠO BAN ĐẦU: tải lại items từ LocalStorage nếu có
 * ------------------------------------------------------------------------- */
loadLocal();
updateAddedCount();
renderList();
