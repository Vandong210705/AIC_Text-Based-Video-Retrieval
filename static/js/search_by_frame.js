const $vcode = document.getElementById('vcode');
const $frame = document.getElementById('frame_idx');
const $btn   = document.getElementById('btnSearch');
const $clr   = document.getElementById('btnClear');
const $res   = document.getElementById('result');
const $info  = document.getElementById('info');
const $thumb = document.getElementById('thumbBox');
const $acts  = document.getElementById('actions');
const $player= document.getElementById('player');

// Tạo link button
function makeLink(href, text, primary=false) {
  const a = document.createElement('a');
  a.href = href;
  a.textContent = text;
  if (primary) a.className = 'primary';
  a.target = '_blank';
  return a;
}

// Chuẩn hóa path
function normalizePath(p) {
  return String(p || '').replace(/\\/g, '/');
}
function toMediaURL(p) {
  const norm = normalizePath(p);
  if (norm.startsWith('data/keyframes/')) {
    return '/media/keyframes/' + norm.slice('data/keyframes/'.length);
  }
  if (norm.startsWith('data/videos/')) {
    return '/media/videos/' + norm.slice('data/videos/'.length);
  }
  return norm;
}

$btn.addEventListener('click', async () => {
  const vcode = ($vcode.value || '').trim();
  const frameIdxStr = ($frame.value || '').trim();
  if (!vcode || !frameIdxStr || Number.isNaN(Number(frameIdxStr))) {
    alert('Vui lòng nhập đủ VCODE và frame_idx hợp lệ!');
    return;
  }

  const url = `/api/resolve_by_frameidx?vcode=${encodeURIComponent(vcode)}&frame_idx=${encodeURIComponent(frameIdxStr)}`;
  let data = null;
  try {
    const rsp = await fetch(url);
    data = await rsp.json();
  } catch {
    alert('Không gọi được API.');
    return;
  }

  $thumb.innerHTML = '';
  $acts.innerHTML = '';
  $info.innerHTML = '';

  if (!data || !data.ok) {
    $info.innerHTML = `<div><code>Lỗi:</code> ${data?.error || 'Không rõ'}</div>`;
    $res.classList.remove('hide');
    return;
  }

  const m = data.matched || {};
  $info.innerHTML = `
    <div><b>VCODE:</b> <code>${data.vcode}</code></div>
    <div><b>frame_idx yêu cầu:</b> <code>${data.request_frame_idx}</code></div>
    <div><b>Khớp gần nhất:</b> n = <code>${m.n}</code>, frame_idx = <code>${m.frame_idx}</code></div>
    <div><b>PTS time:</b> <code>${m.pts_time}s</code> — <b>FPS:</b> <code>${m.fps}</code></div>
    <div><b>imgid:</b> <code>${m.imgid}</code></div>
  `;

  if (m.image_path) {
    const img = document.createElement('img');
    img.src = toMediaURL(m.image_path);
    img.alt = m.imgid;
    $thumb.appendChild(img);
  }

  const watchURL = `/watch?vcode=${encodeURIComponent(data.vcode)}&frame=${encodeURIComponent(m.n)}`;
  $acts.appendChild(makeLink(watchURL, '🎬 Xem video tại frame', true));

  if ($player && data.video_path) {
    $player.src = toMediaURL(data.video_path);
    $player.addEventListener('loadedmetadata', () => {
      const t = Number(data.seek_time_exact ?? data.seek_time ?? 0);
      if (!Number.isNaN(t)) $player.currentTime = t;
    }, { once: true });
  }

  $res.classList.add('grid2');
  $res.classList.remove('hide');
});

$clr.addEventListener('click', () => {
  $vcode.value = '';
  $frame.value = '';
  $info.innerHTML = '';
  $thumb.innerHTML = '';
  $acts.innerHTML = '';
  if ($player) { $player.removeAttribute('src'); $player.load(); }
  $res.classList.add('hide');
});

let CURRENT_FPS = null;

function tryGetFpsFromDOM() {
  const v = getVideoEl();
  if (!v) return null;
  const fromAttr = Number(v.getAttribute('data-fps'));
  return Number.isFinite(fromAttr) && fromAttr > 0 ? fromAttr : null;
}

function calcFrameByTFps(timeSeconds, fps) {
  if (!Number.isFinite(timeSeconds) || !Number.isFinite(fps) || fps <= 0) return null;
  return Math.round(timeSeconds * fps);
}

/* ========================================================================
 * (L) HOOK SAU refreshCurrentByVideo
 * ======================================================================== */
async function _pss_afterRefreshHook() {
  if (!Number.isFinite(CURRENT_FPS) || CURRENT_FPS <= 0) {
    if (Number.isFinite(current.fps) && current.fps > 0) {
      CURRENT_FPS = current.fps;
    } else {
      const domFps = tryGetFpsFromDOM();
      if (Number.isFinite(domFps) && domFps > 0) CURRENT_FPS = domFps;
    }
  }
  if (Number.isFinite(CURRENT_FPS) && Number.isFinite(current.time)) {
    current.frame_calc = calcFrameByTFps(current.time, CURRENT_FPS);
    current.fps = CURRENT_FPS;
    // Cập nhật UI
    document.getElementById('pss-fps').textContent = CURRENT_FPS;
    document.getElementById('pss-framecalc').textContent = current.frame_calc;
  }
}

/* Gắn hook vào nơi gọi refreshCurrentByVideo */
btnOpenSidebar?.addEventListener('click', () => {
  pssSidebar.classList.add('pss-open');
  pssSidebar.setAttribute('aria-hidden', 'false');
  refreshCurrentByVideo().then(_pss_afterRefreshHook);   // bổ sung
});

video?.addEventListener('pause', () => {
  if (pssSidebar.classList.contains('pss-open'))
    refreshCurrentByVideo().then(_pss_afterRefreshHook);
});

video?.addEventListener('timeupdate', () => {
  if (!pssSidebar.classList.contains('pss-open')) return;
  if (video.currentTime - lastUpdate > 1.0) {
    lastUpdate = video.currentTime;
    refreshCurrentByVideo().then(_pss_afterRefreshHook);
  }
});

/* ========================================================================
 * (M) HIỂN THỊ fps & frame_calc TRONG DANH SÁCH
 * ======================================================================== */
function _pss_appendCalcInfo(textEl, it) {
  if (!Number.isFinite(it.frame_calc) && !Number.isFinite(it.fps)) return;
  const small = document.createElement('div');
  small.style.fontSize = '12px';
  small.style.opacity = '0.8';
  const parts = [];
  if (Number.isFinite(it.fps)) parts.push(`fps=${it.fps}`);
  if (Number.isFinite(it.frame_calc)) parts.push(`frame_calc=${it.frame_calc}`);
  small.textContent = '• ' + parts.join(' | ');
  textEl.appendChild(small);
}

/* Trong renderList(), sau text.textContent=... thì thêm: */
_pss_appendCalcInfo(text, it);

/* ========================================================================
 * (N) THÊM fps & frame_calc VÀO ITEMS VÀ EXPORT
 * ======================================================================== */
function addCurrentItem() {
  if (!current.vcode || current.n == null || current.frame_idx == null) return;
  const mode = (selMode.value || 'kis').toLowerCase();
  items.push({
    mode,
    vcode: current.vcode,
    n: current.n,
    frame_idx: current.frame_idx,
    time: current.time,
    fps: Number.isFinite(CURRENT_FPS) ? CURRENT_FPS : null,
    frame_calc: Number.isFinite(current.frame_calc) ? current.frame_calc : null
  });
  updateAddedCount();
  renderList();
}

function buildPayloadForMode(mode) {
  const rows = items.filter(it => it.mode === mode).map(it => ({
    vcode: it.vcode,
    n: it.n,
    frame_idx: it.frame_idx,
    time: it.time,
    fps: it.fps,
    frame_idx_calc: it.frame_calc
  }));
  return { rows };
}
/* =======================================================================
 * (P) HOTFIX CHỈ-THÊM: RÀNG BUỘC LẠI SỰ KIỆN VÀ GỌI HOOK AN TOÀN
 *  - Mục tiêu: tránh lỗi ReferenceError (video/lastUpdate) làm gãy JS,
 *    bảo đảm nút “+ Add từ frame đang dừng” hoạt động.
 *  - Không đụng sửa code cũ; tất cả nằm trong IIFE độc lập.
 * ======================================================================= */
(function pss_hotfix_bindings() {
  try {
    /* --------------------------------------------------------------
     * (P1) Helper: gọi refreshCurrentByVideo rồi chạy _pss_afterRefreshHook
     *  - Dùng Promise.resolve để chạy được dù refreshCurrentByVideo trả Promise
     *    hay không; có optional chaining để không crash nếu chưa định nghĩa.
     * -------------------------------------------------------------- */
    const safeRefresh = () =>
      Promise.resolve(typeof refreshCurrentByVideo === 'function'
        ? refreshCurrentByVideo()
        : null
      ).then(() => {
        if (typeof _pss_afterRefreshHook === 'function') {
          return _pss_afterRefreshHook();
        }
      }).catch(err => console.error('[pss-hotfix] refresh/hook error:', err));

    /* --------------------------------------------------------------
     * (P2) Mở sidebar => làm tươi thông tin ngay
     * -------------------------------------------------------------- */
    if (typeof btnOpenSidebar !== 'undefined' && btnOpenSidebar) {
      btnOpenSidebar.addEventListener('click', () => {
        // nếu phần chính đã add class thì ở đây chỉ bổ sung refresh an toàn
        safeRefresh();
      }, { passive: true });
    }

    /* --------------------------------------------------------------
     * (P3) Gắn listener trực tiếp lên <video> (không dùng biến bên ngoài)
     *  - Dùng biến cục bộ _lastTime để tiết kiệm gọi API.
     * -------------------------------------------------------------- */
    const v = (typeof getVideoEl === 'function') ? getVideoEl() : null;
    if (v) {
      let _lastTime = 0;

      v.addEventListener('pause', () => {
        try {
          // chỉ refresh khi sidebar đang mở
          if (typeof pssSidebar !== 'undefined' &&
              pssSidebar?.classList?.contains('pss-open')) {
            safeRefresh();
          }
        } catch (e) { console.warn('[pss-hotfix] pause handler warn:', e); }
      }, { passive: true });

      v.addEventListener('timeupdate', () => {
        try {
          if (!pssSidebar?.classList?.contains('pss-open')) return;
          const t = Number(v.currentTime || 0);
          if (!Number.isFinite(t)) return;
          if (t - _lastTime > 1.0) {   // giới hạn 1 giây/lần
            _lastTime = t;
            safeRefresh();
          }
        } catch (e) { console.warn('[pss-hotfix] timeupdate handler warn:', e); }
      }, { passive: true });
    }

    /* --------------------------------------------------------------
     * (P4) Bảo hiểm: re-bind nút Add phòng trường hợp binding trước đó fail
     *  - Nếu addCurrentItem bị lỗi, log ra console để bạn thấy ngay.
     * -------------------------------------------------------------- */
    if (typeof btnAddCurrent !== 'undefined' && btnAddCurrent) {
      btnAddCurrent.addEventListener('click', () => {
        try {
          if (typeof addCurrentItem === 'function') {
            addCurrentItem();           // gọi hàm add như cũ
          } else {
            console.error('[pss-hotfix] addCurrentItem() chưa sẵn sàng.');
          }
        } catch (e) {
          console.error('[pss-hotfix] Add error:', e);
          alert('Không thể Add frame. Mở F12 → Console để xem lỗi chi tiết.');
        }
      });
    }

    /* --------------------------------------------------------------
     * (P5) Nhắc DevTools: nếu trước đây JS gãy, hotfix này sẽ phục hồi,
     *  nhưng nên Ctrl+F5 (hard refresh) để xoá cache.
     * -------------------------------------------------------------- */
    console.debug('[pss-hotfix] bindings attached.');
  } catch (e) {
    console.error('[pss-hotfix] init failed:', e);
  }
})();
