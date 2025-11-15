/* ======================================================================
 * visual.js — BẢN SẠCH HỢP NHẤT (KIS / Q&A / TRAKE nhiều dòng)
 *  - Giữ nguyên UI hiện tại (home.html)
 *  - Không phụ thuộc các bản patch cũ (đã gỡ lặp code)
 *  - Có comment theo từng khối
 * ====================================================================== */

/* =========================================================================
 * (A) TIỆN ÍCH CHUNG
 * ========================================================================= */
// ===================== API AIC25 =====================
const AIC25_BASE = "https://eventretrieval.oj.io.vn/api/v2";
const AIC25_USER = "team048";  // username mặc định
const AIC25_PASS = "4XMq6w2vMQ";         // password mặc định
/** Login -> fetch Evaluation -> Submit Answer */
async function submitViaAPI(submissionType, bodyPayload) {
  try {
    // Step 1: Login
    const loginRes = await fetch(`${AIC25_BASE}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: AIC25_USER, password: AIC25_PASS })
    });
    const loginData = await loginRes.json();
    if (!loginRes.ok) throw new Error(loginData.description || "Login failed");
    const sessionId = loginData.sessionId;

    // Step 2: Fetch Evaluation
    const evalRes = await fetch(`${AIC25_BASE}/client/evaluation/list?session=${sessionId}`);
    const evalList = await evalRes.json();
    const active = evalList.find(e => e.type === "SYNCHRONOUS" && e.status === "ACTIVE");
    if (!active) throw new Error("No active evaluation found");
    const evalId = active.id

    // Step 3: Submit Answer
    const submitRes = await fetch(`${AIC25_BASE}/submit/${evalId}?session=${sessionId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(bodyPayload)
    });
    const text = await submitRes.text();
    alert(`✅ ${submissionType} submitted: ${submitRes.status}\n\n${text}`);
  } catch (err) {
    alert(`❌ ${submissionType} failed: ${err.message}`);
  }
}
// =====================================================

/** Form tìm kiếm để build URL Find Similar giữ tham số hiện tại */
const searchForm = document.querySelector('form[action*="textsearch"]');

/** Lấy giá trị input theo name trong form (dùng build URL) */
const getVal = (name) =>
  (searchForm?.querySelector(`input[name="${name}"]`)?.value ?? '').trim();

/** Rút mã video từ path keyframe
 * "data/keyframes/Keyframes_L21/L21_V001/020.jpg" -> "L21_V001"
 */
function extractVcode(path) {
  const parts = String(path).split('/');
  return parts.length >= 2 ? parts[parts.length - 2] : 'unknown';
}

/** Rút chỉ số keyframe n từ tên file
 * ".../007.jpg" -> 7 ; ".../00020.webp" -> 20
 */
function extractN(path) {
  const fname = (String(path).split('/').pop() || '').toLowerCase();
  const m = fname.match(/(\d+)/);
  return m ? parseInt(m[1], 10) : 0;
}

/** Biến global lưu lựa chọn hiện hành (phục vụ nút Add) */
window.Sel = window.Sel || { vcode: null, frame_idx: null };

/** Đồng hồ Added dùng chung (tuỳ theo mode) */
function setAddedCounter(n) {
  const el1 = document.getElementById('addedCount');
  const el2 = document.getElementById('addedCountPlayer');
  if (el1) el1.textContent = String(n);
  if (el2) el2.textContent = String(n);
}

/* =========================================================================
 * (B) PREVIEW & NÚT SHOW VIDEO
 * ========================================================================= */

/** Khi click 1 card keyframe -> cập nhật preview + ghi lựa chọn cho Add */
window.onPick = function (card) {
  // --- lấy data từ item ---
  const id    = card.getAttribute('data-id');     // id nội bộ (chỉ hiển thị)
  const path  = card.getAttribute('data-path');   // đường dẫn ảnh
  const score = card.getAttribute('data-score');  // điểm xếp hạng

  // --- phần tử panel ---
  const ph    = document.getElementById('pvPh');
  const img   = document.getElementById('pvImg');
  const vid   = document.getElementById('pvVid');
  const idEl  = document.getElementById('pvId');
  const scEl  = document.getElementById('pvScore');
  const tgBtn = document.getElementById('btnToggle');
  const sim   = document.getElementById('btnSimilar');

  if (!img || !vid || !idEl || !scEl || !tgBtn || !sim) return;

  // --- cập nhật ảnh preview ---
  img.src = '/get_img?fpath=' + encodeURIComponent(path);
  img.classList.remove('hidden');
  vid.classList.add('hidden');
  if (ph) ph.classList.add('hidden');
  tgBtn.disabled = false;

  // --- cập nhật text info ---
  idEl.textContent = id ?? '—';
  scEl.textContent = Number(score || 0).toFixed(4);

  // --- build URL Find similar (giữ tham số UI) ---
  const params = new URLSearchParams({
    imgid: id,
    index: 0,
    textquery: getVal('textquery'),
    search_type: getVal('search_type') || 'visual',
    topk: getVal('topk') || '100'
  });
  sim.href = '/imgsearch?' + params.toString();
  sim.removeAttribute('aria-disabled');

  // --- chuẩn bị Show Video & ghi lựa chọn Add ---
  const vcode = extractVcode(path);
  const n     = extractN(path);
  tgBtn.dataset.vcode = vcode;
  tgBtn.dataset.frame = String(n);

  // Ghi lựa chọn toàn cục cho 3 mode
  window.Sel.vcode = vcode;
  window.Sel.frame_idx = n;
  window.currentVcode = vcode;       // dự phòng cho code cũ (nếu có)
  window.currentFrameIdx = n;

  // Bật nút Add (đổi style cho rõ)
  const btnAdd = document.getElementById('btnAddFromPreview');
  if (btnAdd) {
    btnAdd.disabled = false;
    btnAdd.classList.remove('bg-gray-400');
    btnAdd.classList.add('bg-emerald-600','hover:bg-emerald-700','text-white');
  }
};

/** Nút Show video -> mở tab mới tới /watch?vcode=<vcode>&frame=<n> */
document.getElementById('btnToggle')?.addEventListener('click', function () {
  const vcode = this.dataset.vcode;
  const n     = this.dataset.frame || '';
  if (!vcode) return;

  const url = new URL('/watch', window.location.origin);
  url.searchParams.set('vcode', vcode);
  if (n !== '') url.searchParams.set('frame', n);

  window.open(
    url.toString(),
    '_blank',
    'noopener,noreferrer,width=1280,height=720,resizable,scrollbars'
  );
});

/* =========================================================================
 * (C) MODE CHỌN HÌNH THỨC NỘP: KIS | Q&A | TRAKE
 *  - Chặn điều hướng 3 tab, chỉ đổi 'mode' + highlight
 *  - Gắn hành vi cho Add/Submit theo mode
 * ========================================================================= */

const __MODE_KEY = 'submit_mode';
function getMode() {
  const m = (localStorage.getItem(__MODE_KEY) || '').toLowerCase();
  return ['kis','qa','trake'].includes(m) ? m : 'kis';
}
function setMode(m) {
  const mode = (m||'').toLowerCase();
  if (!['kis','qa','trake'].includes(mode)) return;
  localStorage.setItem(__MODE_KEY, mode);
  highlightModeTab(mode);
  // Gợi ý nhỏ cạnh Submit
  const hint = document.getElementById('csvFilenameHint');
  if (hint) hint.textContent = `(${mode.toUpperCase()} mode)`;
  // Rebind hành vi nút theo mode
  rebindActionsForMode();
}
function highlightModeTab(mode) {
  const tabs = {
    kis:   document.querySelector('a[href="/kis"]'),
    qa:    document.querySelector('a[href="/qa"]'),
    trake: document.querySelector('a[href="/trake"]'),
  };
  Object.values(tabs).forEach(a => a && a.classList.remove('border','bg-blue-50','text-blue-700'));
  if (tabs[mode]) tabs[mode].classList.add('border','bg-blue-50','text-blue-700');
}
function wireModeTabs() {
  const bind = (sel, mode) => {
    const el = document.querySelector(sel);
    if (!el) return;
    el.addEventListener('click', (e) => {
      e.preventDefault();
      setMode(mode);
    });
    el.classList.add('cursor-pointer');
  };
  bind('a[href="/kis"]',   'kis');
  bind('a[href="/qa"]',    'qa');
  bind('a[href="/trake"]', 'trake');
}

/* =========================================================================
 * (D) KIS — danh sách dòng, submit qua /export/kis
 * ========================================================================= */

const KIS_ROWS_KEY   = 'kis_rows';
const KIS_FNAME_KEY  = 'kis_fname';
// Giới hạn đơn dòng: chỉ cho phép 1 dòng nộp
const KIS_MAX_LINES  = 1;

function kis_rows_get() { try { return JSON.parse(localStorage.getItem(KIS_ROWS_KEY)||'[]'); } catch { return []; } }
function kis_rows_set(a) { localStorage.setItem(KIS_ROWS_KEY, JSON.stringify((a||[]).slice(0,KIS_MAX_LINES))); syncAddedCounter(); }
function kis_fname_get() { return localStorage.getItem(KIS_FNAME_KEY) || 'submit_kis.csv'; }
function kis_fname_set(n){ localStorage.setItem(KIS_FNAME_KEY, String(n||'').trim()); }

function kis_addLine(vcode, frameIdx) {
  // Chuyển sang chỉ 1 dòng: nếu đã có dòng thì thay thế, không báo lỗi
  const rows = kis_rows_get();
  const newRow = { vcode:String(vcode).trim(), frame_idx: parseInt(frameIdx,10)||0 };
  if (rows.length === 0) {
    rows.push(newRow);
  } else {
    rows[0] = newRow; // thay thế dòng hiện có
  }
  kis_rows_set(rows);
  return true;
}

/** Thu thập keyframes đang hiển thị (dùng bổ sung cho đủ 100 nếu cần) */
function collectGridFrames() {
  const cards = document.querySelectorAll('.card[data-path][data-frame]');
  const out = [];
  cards.forEach(card => {
    const path  = card.getAttribute('data-path')  || '';
    const frame = card.getAttribute('data-frame');
    const parts = path.split('/').filter(Boolean);
    const vcode = parts.length >= 2 ? parts[parts.length - 2] : null;
    const n = frame != null ? parseInt(frame, 10) : NaN;
    if (vcode && Number.isInteger(n) && n >= 0) {
      out.push({ vcode, frame_idx: n });
    }
  });
  return out;
}

/** Xây 100 dòng: ưu tiên các dòng user đã Add, sau đó bổ sung từ grid */
function kis_build_100_rows() {
  const MAX = 100;
  const added = kis_rows_get();
  const grid  = collectGridFrames();
  const seen = new Set();
  const key = (r) => `${r.vcode}#${r.frame_idx}`;
  const finalRows = [];

  for (const r of added) {
    const k = key(r); if (!seen.has(k)) { finalRows.push(r); seen.add(k); if (finalRows.length>=MAX) return finalRows; }
  }
  for (const r of grid) {
    const k = key(r); if (!seen.has(k)) { finalRows.push(r); seen.add(k); if (finalRows.length>=MAX) return finalRows; }
  }
  if (finalRows.length > 0) while (finalRows.length < MAX) finalRows.push(finalRows[finalRows.length-1]);
  return finalRows;
}

/** Submit KIS: POST lên /export/kis -> tải file CSV */
function kis_getSubmitURL(baseURL) { // baseURL thường là '/export/kis'
  try {
    const onPlayer = window.location.pathname.startsWith('/watch');
    if (onPlayer) {
      // giữ nguyên query cũ (nếu có), chỉ thêm &nopad=1
      const u = new URL(baseURL, window.location.origin);
      u.searchParams.set('nopad', '1');
      return u.pathname + u.search; // trả về path + query để fetch như cũ
    }
  } catch (_) {}
  return baseURL;
}

function kis_build_rows() {
  return kis_rows_get();
}
async function kis_submit() {
  const filename = kis_fname_get();
  const onPlayer = window.location.pathname.includes('/watch');

  // (1) Nếu ở player: chỉ lấy đúng các dòng draft hiện có
  let rows;
  if (onPlayer) {
    if (typeof kis_build_rows === 'function') {
      rows = kis_build_rows();   // hàm này trả ra danh sách draft thực tế
    } else {
      rows = [];  // fallback
    }
  } else {
    // (2) Nếu không phải player: giữ hành vi cũ (pad 100 dòng)
    rows = kis_build_100_rows();
  }

  const payload = { rows, filename };
  if (onPlayer) payload.no_pad = true;  // [THÊM] báo server không pad

  try {
    const res = await fetch('/export/kis', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      const t = await res.text();
      alert('Export failed: ' + t);
      return;
    }

    // tải file như cũ
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || 'submit_kis.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } catch (err) {
    alert('Export error: ' + (err && err.message ? err.message : String(err)));
  }
}


/* =========================================================================
 * (E) Q&A — nhiều dòng: [{video, frame, answer}] -> CSV client
 * ========================================================================= */

const QA_ROWS_KEY  = 'qa_rows';
// Chỉ cho phép 1 dòng Q&A
const QA_MAX_LINES = 1;

function qa_rows_get(){ try { return JSON.parse(localStorage.getItem(QA_ROWS_KEY)||'[]'); } catch { return []; } }
function qa_rows_set(a){ localStorage.setItem(QA_ROWS_KEY, JSON.stringify((a||[]).slice(0, QA_MAX_LINES))); syncAddedCounter(); }

function qa_addLine(vcode, frameIdx, answer) {
  // Nếu đã có 1 dòng thì thay thế (vì chỉ cho 1 dòng)
  const rows = qa_rows_get();
  const ans = String(answer ?? '').trim().slice(0, 100); // ≤100
  const newRow = { video:String(vcode).trim(), frame: parseInt(frameIdx,10)||0, answer: ans };
  if (rows.length === 0) {
    rows.push(newRow);
  } else {
    rows[0] = newRow;
  }
  qa_rows_set(rows);
  return true;
}

function qa_submit() {
  const rows = qa_rows_get();
  if (!rows.length) return alert('Danh sách trống. Hãy Add ít nhất 1 dòng.');
  const lines = rows.map(it => `${it.video}, ${it.frame}, "${it.answer}"`).join('\n');
  const blob = new Blob(["\uFEFF" + rows.join('\n')], { type:'text/csv;charset=utf-8;' });
  const a = Object.assign(document.createElement('a'), { href:URL.createObjectURL(blob), download:'qa_submission.csv' });
  a.click();
}

/* =========================================================================
 * (F) TRAKE — draft 1 dòng + danh sách nhiều dòng (rows)
 *  - draft: { video, frames:Array(N), N }
 *  - rows:  [{ video, frames:Array(N), N }, ...]
 * ========================================================================= */

const TK_DRAFT_KEY = 'trakeDraft';
const TK_ROWS_KEY  = 'trakeRows';
// TRAKE: chỉ 1 dòng chốt được phép
const TK_MAX_LINES = 1;

/** Draft hiện tại */
function tk_draft_get(){ try { return JSON.parse(localStorage.getItem(TK_DRAFT_KEY) || 'null'); } catch { return null; } }
function tk_draft_set(s){
  localStorage.setItem(TK_DRAFT_KEY, JSON.stringify(s));
  // Đồng hồ Trake hiển thị số DÒNG, không phải số frame -> syncAddedCounter()
  syncAddedCounter();
}

/** Khởi tạo N hành động */
function tk_init(N){
  const n = Math.max(1, parseInt(N,10) || 1);
  tk_draft_set({ video:'', frames:Array(n).fill(null), N:n });
}
/** Gán video hiện hành */
function tk_setVideo(v){
  const s = tk_draft_get() || { video:'', frames:[], N:0 };
  s.video = String(v||'').trim();
  tk_draft_set(s);
}
/** Đặt frame cho hành động i (1..N) */
function tk_setAt(i1, frameIdx){
  const s = tk_draft_get();
  if (!s) return alert('Chưa đặt số hành động (N).');
  const i = parseInt(i1,10);
  if (!(i>=1 && i<=s.N)) return alert(`Chỉ số i phải trong [1..${s.N}].`);
  s.frames[i-1] = parseInt(frameIdx,10)||0;
  tk_draft_set(s);
}

/** Danh sách nhiều dòng */
function tk_rows_get(){ try { return JSON.parse(localStorage.getItem(TK_ROWS_KEY) || '[]'); } catch { return []; } }
function tk_rows_set(rows){
  localStorage.setItem(TK_ROWS_KEY, JSON.stringify((rows||[]).slice(0, TK_MAX_LINES)));
  syncAddedCounter();
}

/** Thêm 1 dòng từ draft vào rows (yêu cầu đủ N frame) */
function tk_addLineFromDraft() {
  const s = tk_draft_get();
  if (!s) return alert('Chưa khởi tạo N. Bấm Set N trước.');
  if (!s.video) return alert('Chưa đặt tên video. Hãy Add ít nhất 1 frame để hệ thống ghi video.');
  if (s.frames.some(x => x == null)) return alert('Chưa đủ N frame cho tất cả hành động.');

  // Chỉ cho 1 dòng: nếu đã có thì thay thế
  const rows = tk_rows_get();
  const newRow = { video:s.video, frames:s.frames.slice(), N:s.N };
  if (rows.length === 0) {
    rows.push(newRow);
  } else {
    rows[0] = newRow;
  }
  tk_rows_set(rows);

  // Reset frames để làm dòng kế tiếp (giữ nguyên video/N cho tiện)
  tk_draft_set({ video:s.video, N:s.N, frames:Array(s.N).fill(null) });
}

/** Xuất CSV nhiều dòng: <video>, f1, f2, ..., fN */
function tk_submit_all() {
  const rows = tk_rows_get();
  // Nếu draft đang đủ N mà chưa add -> hỏi chốt luôn
  const s = tk_draft_get();
  if (s && s.video && Array.isArray(s.frames) && !s.frames.some(x => x==null)) {
    const addNow = confirm('Draft hiện tại đã đủ frame. Thêm vào danh sách trước khi Submit không?');
    if (addNow) { rows.push({ video:s.video, frames:s.frames.slice(), N:s.N }); }
  }
  if (!rows.length) return alert('Chưa có dòng nào. Hãy bấm "Add Line" sau khi gán đủ N frame.');
  const lines = rows.map(r => [r.video, ...r.frames].join(', ')).join('\n');
  const blob = new Blob([lines], { type:'text/csv;charset=utf-8;' });
  const a = Object.assign(document.createElement('a'), { href:URL.createObjectURL(blob), download:'trake_submission.csv' });
  a.click();
}

/** Nút Set N (tạo đúng 1 lần, chỉ khi ở Trake) */
function ensureTrakeSetNButton() {
  if (getMode() !== 'trake') return;
  if (document.getElementById('trakeSetN')) return;
  const submitBtn = document.getElementById('btnSubmitCSV'); if (!submitBtn) return;

  const btn = document.createElement('button');
  btn.id = 'trakeSetN';
  btn.textContent = 'Set N';
  btn.className = 'px-3 py-2 rounded-md bg-slate-200 hover:bg-slate-300 text-slate-800 text-sm';
  submitBtn.parentNode.insertBefore(btn, submitBtn);

  btn.addEventListener('click', () => {
    let s = tk_draft_get();
    if (!s) { tk_init(4); s = tk_draft_get(); }
    const curN = s.N || 4;
    const input = prompt('Nhập số hành động (N ≥ 1):', String(curN));
    if (input === null) return;
    const nNew = Math.max(1, parseInt(input, 10) || 1);
    const frames = Array.isArray(s.frames) ? s.frames.slice(0, nNew) : [];
    while (frames.length < nNew) frames.push(null);
    tk_draft_set({ video: s.video || '', frames, N: nNew });

    const hint = document.getElementById('csvFilenameHint');
    if (hint) hint.textContent = `(TRAKE mode, N=${nNew})`;
  });

  // Hiển thị N hiện tại ở hint
  const s0 = tk_draft_get();
  const hint = document.getElementById('csvFilenameHint');
  if (hint) hint.textContent = s0 && s0.N ? `(TRAKE mode, N=${s0.N})` : `(TRAKE mode)`;
}

/** Nút Add Line (tạo đúng 1 lần, chỉ khi ở Trake) */
function ensureTrakeAddLineButton() {
  if (getMode() !== 'trake') return;
  if (document.getElementById('trakeAddLine')) return;
  const submitBtn = document.getElementById('btnSubmitCSV'); if (!submitBtn) return;

  const btn = document.createElement('button');
  btn.id = 'trakeAddLine';
  btn.textContent = 'Add Line';
  btn.className = 'px-3 py-2 rounded-md bg-slate-200 hover:bg-slate-300 text-slate-800 text-sm';
  submitBtn.parentNode.insertBefore(btn, submitBtn);

  btn.addEventListener('click', tk_addLineFromDraft);
}

/* =========================================================================
 * (G) REBIND NÚT ADD / SUBMIT THEO MODE
 *  - Clone & replace để loại bỏ mọi listener cũ.
 * ========================================================================= */

function cloneReplace(el){ if (!el) return null; const c = el.cloneNode(true); el.parentNode.replaceChild(c, el); return c; }

function rebindActionsForMode() {
  const mode = getMode();

  // 1) Nút Add — mỗi mode một hành vi
  let btnAdd = document.getElementById('btnAddFromPreview');
  btnAdd = cloneReplace(btnAdd);
  if (btnAdd) {
    btnAdd.disabled = false;
    btnAdd.addEventListener('click', () => {
      const v = window.Sel?.vcode || window.currentVcode;
      const f = window.Sel?.frame_idx ?? window.currentFrameIdx;
      if (!v || typeof f === 'undefined') return alert('Hãy chọn 1 frame (hoặc pause video) trước khi Add.');

      if (mode === 'kis') {
        if (!kis_addLine(v, f)) alert('Đã đủ 100 dòng.');
      }
      else if (mode === 'qa') {
        const a = prompt('Nhập Answer (VN/EN, ≤100 ký tự):','');
        if (a === null) return;
        if (!qa_addLine(v, f, a)) alert('Đã đủ 100 dòng.');
      }
      else if (mode === 'trake') {
        if (!tk_draft_get()) tk_init(4);            // nếu chưa có N -> mặc định 4
        tk_setVideo(v);                              // luôn set video theo lựa chọn
        const s = tk_draft_get();
        const i = prompt(`Gán vào hành động thứ mấy? (1..${s.N})`, '1');
        if (i) tk_setAt(i, f);
      }
    });
  }

  // 2) Nút Submit — mỗi mode một hành vi
  // let btnSubmit = document.getElementById('btnSubmitCSV');
  // btnSubmit = cloneReplace(btnSubmit);
  // if (btnSubmit) {
  //   btnSubmit.addEventListener('click', () => {
  //     if (mode === 'kis')   return kis_submit();
  //     if (mode === 'qa')    return qa_submit();
  //     if (mode === 'trake') return tk_submit_all();
  //   });
  // }

  // 3) Nút Add File (đặt tên CSV KIS) — giữ nguyên cho KIS, hiển thị hint cho mode khác
  const btnSetFn = document.getElementById('btnSetFilename');
  const fnHint   = document.getElementById('csvFilenameHint');
  if (btnSetFn) {
    btnSetFn.replaceWith(btnSetFn.cloneNode(true));
  }
  const btnSetFn2 = document.getElementById('btnSetFilename');
  if (btnSetFn2) {
    btnSetFn2.addEventListener('click', () => {
      if (getMode() !== 'kis') {
        alert('Đổi tên file chỉ áp dụng cho KIS. (QA/Trake xuất mặc định)');
        return;
      }
      const cur = kis_fname_get();
      const name = prompt('Đặt tên file CSV (KIS):', cur);
      if (name !== null) {
        kis_fname_set(name);
        if (fnHint) fnHint.textContent = `(${getMode().toUpperCase()} mode) ${name}`;
      }
    });
  }

  // 4) Đồng bộ counter hiển thị theo mode
  syncAddedCounter();

  // 5) Bảo đảm nút phụ cho Trake
  ensureTrakeSetNButton();
  ensureTrakeAddLineButton();
}

/** Đồng bộ counter theo mode:
 *  - KIS  : số dòng đã Add trong kis_rows
 *  - QA   : số dòng đã Add trong qa_rows
 *  - Trake: số dòng đã chốt trong trakeRows
 */
function syncAddedCounter() {
  const mode = getMode();
  if (mode === 'kis') {
    setAddedCounter(Math.min(kis_rows_get().length, KIS_MAX_LINES));
  } else if (mode === 'qa') {
    setAddedCounter(Math.min(qa_rows_get().length, QA_MAX_LINES));
  } else if (mode === 'trake') {
    setAddedCounter(Math.min(tk_rows_get().length, TK_MAX_LINES));
  }
}

/* =========================================================================
 * (H) PLAYER / TIỆN ÍCH KHÁC
 * ========================================================================= */

/** Nút Add từ trang /watch (nếu có) -> thêm KIS */
(function () {
  const btn = document.getElementById('btnAddFromPlayer');
  if (!btn) return; // chỉ tồn tại ở trang player

  const vcode = (document.getElementById('vcode')?.textContent || '').trim();
  const video = document.getElementById('videoPlayer');
  const fiEstEl = document.getElementById('frame_idx_est'); // nơi hiển thị frame_idx ≈ round(t*fps)
  const fpsEl   = document.getElementById('fps_val');       // nơi hiển thị fps (đọc từ /get_fps)

  // helper: lấy số nguyên từ innerText; NaN nếu không hợp lệ
  function readIntFrom(el) {
    if (!el) return NaN;
    const txt = (el.textContent || '').trim().replace(/[^\d\-]/g, '');
    const val = Number(txt);
    return Number.isFinite(val) ? parseInt(val, 10) : NaN;
  }

  // helper: lấy fps từ UI; NaN nếu không đọc được
  function readFPS() {
    if (!fpsEl) return NaN;
    // fps_val có thể là "30.000" hoặc "30.000 (fallback)"
    const num = parseFloat((fpsEl.textContent || '').replace(/[^\d.]/g, ''));
    return Number.isFinite(num) && num > 0 ? num : NaN;
  }

  btn.addEventListener('click', () => {
    try {
      if (!vcode) { alert('Thiếu vcode.'); return; }

      // 1) ƯU TIÊN: lấy frame_idx đã render sẵn ở #frame_idx_est
      let frame_idx = readIntFrom(fiEstEl);

      // 2) FALLBACK: tự tính từ time pause * fps đọc ở #fps_val
      if (!Number.isInteger(frame_idx)) {
        const t   = video ? Number(video.currentTime || 0) : 0;
        const fps = readFPS();
        if (!Number.isFinite(fps)) {
          alert('Chưa có FPS. Hãy pause 1 lần để hệ thống đọc map và tính frame.');
          return;
        }
        frame_idx = Math.round(t * fps);
      }

      if (!Number.isInteger(frame_idx)) {
        alert('Chưa xác định được frame hiện tại. Hãy pause video rồi thử lại.');
        return;
      }

      // 3) Hành vi theo mode (giữ nguyên các hàm của visual.js)
      const mode = (typeof getMode === 'function' ? getMode() : (localStorage.getItem('submit_mode')||'kis')).toLowerCase();

      if (mode === 'kis') {
        if (typeof kis_addLine === 'function') {
          if (!kis_addLine(vcode, frame_idx)) alert('Đã đủ 100 dòng.');
        } else alert('Không tìm thấy hàm kis_addLine.');
      }
      else if (mode === 'qa') {
        if (typeof qa_addLine === 'function') {
          const a = prompt('Nhập Answer (VN/EN, ≤100 ký tự):','');
          if (a === null) return;
          if (!qa_addLine(vcode, frame_idx, a)) alert('Đã đủ 100 dòng.');
        } else alert('Không tìm thấy hàm qa_addLine.');
      }
      else if (mode === 'trake') {
        if (typeof tk_draft_get === 'function' && typeof tk_setVideo === 'function' && typeof tk_setAt === 'function') {
          if (!tk_draft_get() && typeof tk_init === 'function') tk_init(4);
          tk_setVideo(vcode);
          const s = tk_draft_get();
          const i = prompt(`Gán vào hành động thứ mấy? (1..${s?.N || 4})`, '1');
          if (i) tk_setAt(i, frame_idx);
        } else alert('Không tìm thấy hàm Trake.');
      }

      if (typeof syncAddedCounter === 'function') syncAddedCounter();
    } catch (e) {
      console.warn('[Add-from-Player] error:', e);
    }
  });
})();

/** Mở trang /allframes?vcode=... trong tab mới (nếu cần) */
function goAllFrames(vcode) {
  const url = `/allframes?vcode=${encodeURIComponent(vcode)}`;
  window.open(url, '_blank');
}

/* =========================================================================
 * (I) KHỞI ĐỘNG
 * ========================================================================= */

document.addEventListener('DOMContentLoaded', () => {
  wireModeTabs();               // bắt 3 tab để đổi mode (không điều hướng)
  setMode(getMode() || 'kis');  // chọn mode ban đầu (mặc định KIS)
  syncAddedCounter();           // hiển thị Added theo mode
});

/* ======================================================================
 * [THÊM] Bảng “Nháp (Preview)” hiển thị các mục sẽ được tải về
 *  - Tự tạo một khối UI dưới phần Actions (panel phải)
 *  - Render khác nhau cho KIS / Q&A / TRAKE
 *  - Có nút xoá từng dòng & xoá tất cả
 * ====================================================================== */

/** (1) Tạo khung UI 1 lần nếu chưa có */
function ensureDraftPanelUI() {
  // Tìm panel phải (nơi có nút Submit)
  const submitBtn = document.getElementById('btnSubmitCSV');
  if (!submitBtn) return;
  const container = submitBtn.closest('aside') || submitBtn.parentElement;
  if (!container) return;

  // Nếu đã có khung thì thôi
  if (document.getElementById('draftPanel')) return;

  // Tạo khối “Nháp (Preview)”
  const wrap = document.createElement('div');
  wrap.id = 'draftPanel';
  wrap.className = 'mt-4 border rounded bg-blue p-3';
  wrap.innerHTML = `
    <div class="flex items-center justify-between mb-2">
      <div class="text-sm font-semibold">Nháp (Preview)</div>
      <div class="text-xs text-slate-500" id="draftPanelModeHint"></div>
    </div>
    <div id="draftPanelBody" class="space-y-2 text-sm"></div>
    <div class="mt-2 flex items-center gap-2">
      <button id="btnDraftClear" class="px-2 py-1 rounded border hover:bg-slate-50 text-xs">Xoá tất cả</button>
    </div>
  `;
  // Chèn ngay phía dưới cụm nút Submit
  container.appendChild(wrap);

  // Gắn handler “Xoá tất cả”
  const btnClear = wrap.querySelector('#btnDraftClear');
  btnClear.addEventListener('click', () => {
    const mode = getMode();
    if (!confirm('Xoá toàn bộ nháp hiện tại?')) return;
    if (mode === 'kis') {
      localStorage.setItem('kis_rows', '[]');
    } else if (mode === 'qa') {
      localStorage.setItem('qa_rows', '[]');
    } else if (mode === 'trake') {
      localStorage.setItem('trakeRows', '[]'); // chỉ xoá danh sách dòng
      // Tùy bạn có muốn xoá draft luôn không; mặc định giữ draft để tiếp tục làm
      // localStorage.removeItem('trakeDraft');
    }
    renderDraftPanel();   // vẽ lại
    syncAddedCounter();   // đếm lại
  });

  // Delegation: Xoá 1 dòng (nếu có nút data-del-index)
  wrap.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-del-index]');
    if (!btn) return;
    const idx = parseInt(btn.getAttribute('data-del-index'), 10);
    const mode = getMode();
    if (Number.isNaN(idx)) return;

    if (mode === 'kis') {
      const rows = kis_rows_get();
      rows.splice(idx, 1);
      kis_rows_set(rows);
    } else if (mode === 'qa') {
      const rows = qa_rows_get();
      rows.splice(idx, 1);
      qa_rows_set(rows);
    } else if (mode === 'trake') {
      const rows = tk_rows_get();
      rows.splice(idx, 1);
      tk_rows_set(rows);
    }
    renderDraftPanel();
    syncAddedCounter();
  });
}

/** (2) Render bảng tuỳ theo mode */
function renderDraftPanel() {
  ensureDraftPanelUI();
  const body = document.getElementById('draftPanelBody');
  const hint = document.getElementById('draftPanelModeHint');
  if (!body || !hint) return;

  const mode = getMode();
  hint.textContent = `Chế độ: ${mode.toUpperCase()}`;

  // Xoá nội dung cũ
  body.innerHTML = '';

  if (mode === 'kis') {
    // Hiển thị draft KIS: luôn show current vcode + currentTime * 1000 (ms), sau đó list dòng (tối đa 1)
    const curV = (window.Sel && window.Sel.vcode) || (window.currentVcode) || '';
    const videoEl = document.getElementById('videoPlayer');
    const curTimeSec = videoEl ? (Number(videoEl.currentTime) || 0) : 0;
    const curTimeMs = Math.round(curTimeSec * 1000);

    // Thẻ thông tin nhanh ở đầu
    const info = document.createElement('div');
    info.className = 'text-xs text-slate-600 mb-2';
    info.innerHTML = `<span class="font-mono">VCODE: ${curV || '—'}</span> &nbsp; <span>time(ms): <b>${curTimeMs}</b></span>`;
    body.appendChild(info);

    // Danh sách dòng đã add (chỉ 1 dòng được phép)
    const rows = kis_rows_get();
    if (!rows.length) {
      const empty = document.createElement('div');
      empty.className = 'text-xs text-slate-500';
      empty.innerHTML = 'Chưa có dòng nào. Hãy chọn frame rồi bấm Add. (Hoặc bấm Add từ trang /watch để lấy thời gian hiện tại)';
      body.appendChild(empty);
      // Gợi ý cách nộp
      const tip = document.createElement('div');
      tip.className = 'text-xs text-slate-500 mt-2';
      tip.textContent = 'Chỉ được nộp 1 dòng. Dòng mới sẽ thay thế dòng hiện có.';
      body.appendChild(tip);
      return;
    }

    rows.forEach((r, i) => {
      const item = document.createElement('div');
      item.className = 'flex items-center justify-between border rounded px-2 py-1';
      item.innerHTML = `
        <div class="font-mono">${r.vcode}, ${r.frame_idx}</div>
        <button class="text-xs text-red-600 hover:underline" data-del-index="${i}">Xoá</button>
      `;
      body.appendChild(item);
    });

    // Gợi ý cách nộp
    const tip2 = document.createElement('div');
    tip2.className = 'text-xs text-slate-500 mt-2';
    tip2.textContent = 'Chỉ được nộp 1 dòng. Dòng mới sẽ thay thế dòng hiện có.';
    body.appendChild(tip2);

  } else if (mode === 'qa') {
    // QA: danh sách {video, frame, answer}
    const rows = qa_rows_get();
    if (!rows.length) {
      body.innerHTML = `<div class="text-xs text-slate-500">Chưa có dòng nào. Bấm Add để thêm Answer cho frame đã chọn.</div>`;
      return;
    }
    rows.forEach((r, i) => {
      const item = document.createElement('div');
      item.className = 'border rounded px-2 py-1';
      item.innerHTML = `
        <div class="flex items-center justify-between">
          <div class="font-mono">${r.video}, ${r.frame}</div>
          <button class="text-xs text-red-600 hover:underline" data-del-index="${i}">Xoá</button>
        </div>
        <div class="text-xs italic break-words">"${r.answer}"</div>
      `;
      body.appendChild(item);
    });
    const tip = document.createElement('div');
    tip.className = 'text-xs text-slate-500';
    tip.textContent = 'Chỉ được nộp 1 dòng QA; file sẽ chứa dòng hiện tại.';
    body.appendChild(tip);

  } else if (mode === 'trake') {
    // TRAKE: hiển thị draft hiện tại + danh sách rows đã chốt
    const draft = tk_draft_get();
    // 2.1 Draft hiện tại
    const draftBox = document.createElement('div');
    draftBox.className = 'border rounded p-2 bg-slate-50';
    if (!draft) {
      draftBox.innerHTML = `<div class="text-xs text-slate-500">Chưa khởi tạo N. Hãy bấm "Set N".</div>`;
    } else {
      const { video, N, frames } = draft;
      const lines = [];
      for (let i = 0; i < N; i++) {
        const val = (frames && frames[i] != null) ? frames[i] : '—';
        lines.push(`<span class="px-1 py-0.5 rounded border">${i+1}:${val}</span>`);
      }
      draftBox.innerHTML = `
        <div class="text-xs mb-1">Draft hiện tại:</div>
        <div class="text-xs"><b>Video:</b> <span class="font-mono">${video || '(chưa có)'}</span> &nbsp; <b>N:</b> ${N}</div>
        <div class="mt-1 flex flex-wrap gap-1 text-xs">${lines.join(' ')}</div>
        <div class="mt-1 text-[11px] text-slate-500">Bấm Add để gán frame vào vị trí (sẽ hỏi “hành động thứ mấy?”).</div>
      `;
    }
    body.appendChild(draftBox);

    // 2.2 Danh sách dòng đã chốt
    const rows = tk_rows_get();
    const head = document.createElement('div');
    head.className = 'mt-2 text-xs text-slate-500';
    head.textContent = `Đã chốt: ${rows.length} dòng`;
    body.appendChild(head);

    if (!rows.length) {
      const empty = document.createElement('div');
      empty.className = 'text-xs text-slate-500';
      empty.textContent = 'Chưa có dòng nào. Khi draft đủ N frame, bấm "Add Line" để chốt.';
      body.appendChild(empty);
    } else {
      rows.forEach((r, i) => {
        const item = document.createElement('div');
        item.className = 'border rounded px-2 py-1';
        const seq = r.frames.map((f, idx) => `<span class="px-1 py-0.5 rounded border">${idx+1}:${f}</span>`).join(' ');
        item.innerHTML = `
          <div class="flex items-center justify-between">
            <div class="text-xs"><b class="font-mono">${r.video}</b> &nbsp; <span class="text-slate-500">N=${r.N}</span></div>
            <button class="text-xs text-red-600 hover:underline" data-del-index="${i}">Xoá</button>
          </div>
          <div class="mt-1 flex flex-wrap gap-1 text-xs">${seq}</div>
        `;
        body.appendChild(item);
      });

      const tip = document.createElement('div');
      tip.className = 'text-xs text-slate-500';
      tip.textContent = 'Chỉ được nộp 1 dòng TRAKE; dòng mới sẽ thay thế dòng đã chốt.';
      body.appendChild(tip);
    }
  }
}



/** (3) Kết nối vòng đời: vẽ lại khi:
 *  - DOM sẵn sàng
 *  - đổi mode (rebindActionsForMode đã có)
 *  - sau khi Add / Add Line / Clear / Delete
 */
document.addEventListener('DOMContentLoaded', () => {
  ensureDraftPanelUI();
  renderDraftPanel();
});

// Nếu có hàm rebindActionsForMode (đã dùng để gắn Add/Submit theo mode), bọc lại để render
if (typeof window.rebindActionsForMode === 'function') {
  const __oldRebindDP = window.rebindActionsForMode;
  window.rebindActionsForMode = function(){
    __oldRebindDP();
    ensureDraftPanelUI();
    renderDraftPanel();
  };
}

// Sau mỗi lần bấm Add / Add Line, chúng ta đã gọi set vào localStorage → gọi renderDraftPanel()
// Dưới đây “bọc nhẹ” các setter để auto-render.

// KIS
if (typeof window.kis_rows_set === 'function' && !window.__wrap_kis_rows_set_for_preview) {
  const _old = window.kis_rows_set;
  window.kis_rows_set = function(a){ _old(a); renderDraftPanel(); };
  window.__wrap_kis_rows_set_for_preview = true;
}
// QA
if (typeof window.qa_rows_set === 'function' && !window.__wrap_qa_rows_set_for_preview) {
  const _old = window.qa_rows_set;
  window.qa_rows_set = function(a){ _old(a); renderDraftPanel(); };
  window.__wrap_qa_rows_set_for_preview = true;
}
// TRAKE rows
if (typeof window.tk_rows_set === 'function' && !window.__wrap_tk_rows_set_for_preview) {
  const _old = window.tk_rows_set;
  window.tk_rows_set = function(a){ _old(a); renderDraftPanel(); };
  window.__wrap_tk_rows_set_for_preview = true;
}
// TRAKE draft
if (typeof window.tk_draft_set === 'function' && !window.__wrap_tk_draft_set_for_preview) {
  const _old = window.tk_draft_set;
  window.tk_draft_set = function(s){ _old(s); renderDraftPanel(); };
  window.__wrap_tk_draft_set_for_preview = true;
}
(function enhanceAddFileButton(){
  const btn = document.getElementById('btnSetFilename');
  if (!btn) return;
  const hint = document.getElementById('csvFilenameHint');

  btn.addEventListener('click', () => {
    const mode = getMode();
    let suggest = '';

    if (mode === 'kis')   suggest = 'query-1-kis.csv';
    if (mode === 'qa')    suggest = 'query-2-qa.csv';
    if (mode === 'trake') suggest = 'query-3-trake.csv';

    const cur = (mode === 'kis') ? (kis_fname_get() || suggest) : suggest;
    const msg = `Đặt tên file CSV (${mode.toUpperCase()}):\n\nGợi ý:\n- KIS   → query-1-kis.csv\n- Q&A   → query-2-qa.csv\n- Trake → query-3-trake.csv\n\nBạn có thể giữ gợi ý hoặc nhập tên khác:`;
    const name = prompt(msg, cur);

    if (name !== null && name.trim()) {
      if (mode === 'kis') {
        kis_fname_set(name.trim());
      } else {
        // QA/Trake không có hàm đặt tên riêng -> chỉ hiển thị hint
        localStorage.setItem(mode + '_fname', name.trim());
      }
      if (hint) hint.textContent = `(${mode.toUpperCase()} mode) ${name.trim()}`;
    }
  });
})();

/* ======================================================================
 * PATCH: Dùng tên file đã chọn cho cả QA & TRAKE khi Submit
 * ====================================================================== */

function qa_fname_get() { return localStorage.getItem('qa_fname') || 'query-2-qa.csv'; }
function trake_fname_get() { return localStorage.getItem('trake_fname') || 'query-3-trake.csv'; }

// Ghi đè nhẹ submit QA để dùng tên file
if (typeof qa_submit === 'function') {
  const __old_qa_submit = qa_submit;
  qa_submit = function() {
    const rows = qa_rows_get();
    if (!rows.length) return alert('Danh sách trống. Hãy Add ít nhất 1 dòng.');
    const lines = rows.map(it => `${it.video}, ${it.frame}, "${it.answer}"`).join('\n');
    const fn = qa_fname_get();
    const blob = new Blob([lines], { type:'text/csv;charset=utf-8;' });
    const a = Object.assign(document.createElement('a'), { href:URL.createObjectURL(blob), download: fn });
    a.click();
  };
}

// Ghi đè nhẹ submit Trake để dùng tên file
if (typeof tk_submit_all === 'function') {
  const __old_tk_submit_all = tk_submit_all;
  tk_submit_all = function() {
    const rows = tk_rows_get();
    const s = tk_draft_get();
    if (s && s.video && Array.isArray(s.frames) && !s.frames.some(x => x==null)) {
      const addNow = confirm('Draft hiện tại đã đủ frame. Thêm vào danh sách trước khi Submit không?');
      if (addNow) { rows.push({ video: s.video, frames: s.frames.slice(), N: s.N }); }
    }
    if (!rows.length) return alert('Chưa có dòng nào. Hãy bấm "Add Line" sau khi gán đủ N frame.');
    const lines = rows.map(r => [r.video, ...r.frames].join(', ')).join('\n');
    const fn = trake_fname_get();
    const blob = new Blob([lines], { type:'text/csv;charset=utf-8;' });
    const a = Object.assign(document.createElement('a'), { href:URL.createObjectURL(blob), download: fn });
    a.click();
  };
}

/* ============================================================
 * (NEW) Submit Q&A qua server (map n -> frame_idx), fallback client
 * ============================================================ */

/** Gửi rows Q&A sang /export/qa để server map n->frame_idx rồi trả CSV */
async function qa_submit_server() {
  // (1) Gom rows từ localStorage
  const rows = qa_rows_get(); // [{video, frame, answer}]
  if (!rows.length) {
    alert('Danh sách trống. Hãy Add ít nhất 1 dòng.');
    return;
  }
  const filename = (localStorage.getItem('qa_fname') || 'query-2-qa.csv').trim();

  try {
    // (2) POST JSON lên server
    const res = await fetch('/export/qa', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rows, filename })
    });
    if (!res.ok) throw new Error(await res.text());

    // (3) Tải CSV trả về
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: filename });
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  } catch (err) {
    console.warn('[qa_submit_server] fallback to client CSV:', err);
    // Giữ nguyên hành vi cũ nếu server lỗi (fallback)
    if (typeof qa_submit === 'function') qa_submit();
  }
}

/* Gắn “thử server trước, lỗi thì client” cho nút Submit khi ở QA */
(function hookQaSubmit() {
  document.addEventListener('DOMContentLoaded', () => {
    const btn = document.getElementById('btnSubmitCSV');
    if (!btn) return;
    // Bọc lại sau rebindActionsForMode: chỉ chạy khi mode = 'qa'
    const _rebind = window.rebindActionsForMode;
    if (typeof _rebind === 'function') {
      window.rebindActionsForMode = function() {
        _rebind();
        if (getMode() !== 'qa') return;
        const btn2 = document.getElementById('btnSubmitCSV');
        if (!btn2 || btn2.__qa_server_hooked) return;
        btn2.__qa_server_hooked = true;
        btn2.addEventListener('click', (e) => {
          // chặn hàm cũ bằng cách thử server ngay, nếu fail sẽ tự gọi qa_submit()
          e.stopImmediatePropagation();
          e.preventDefault();
          qa_submit_server();
        }, { capture: true });
      };
    }
  });
})();

/* ============================================================
 * (NEW) Submit TRAKE qua server (map n -> frame_idx), fallback client
 * ============================================================ */

/** Gửi rows TRAKE sang /export/trake để server map n->frame_idx rồi trả CSV */
async function tk_submit_all_server() {
  const rows = tk_rows_get(); // [{video, frames:[n1..], N}]
  const s = tk_draft_get();
  // Nếu draft đang đủ N mà chưa add -> hỏi chốt thêm (giữ logic cũ)
  if (s && s.video && Array.isArray(s.frames) && !s.frames.some(x => x == null)) {
    const addNow = confirm('Draft hiện tại đã đủ frame. Thêm vào danh sách trước khi Submit không?');
    if (addNow) rows.push({ video: s.video, frames: s.frames.slice(), N: s.N });
  }
  if (!rows.length) {
    alert('Chưa có dòng nào. Hãy bấm "Add Line" sau khi gán đủ N frame.');
    return;
  }
  const filename = (localStorage.getItem('trake_fname') || 'query-3-trake.csv').trim();

  try {
    const res = await fetch('/export/trake', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rows, filename })
    });
    if (!res.ok) throw new Error(await res.text());

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: filename });
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  } catch (err) {
    console.warn('[tk_submit_all_server] fallback to client CSV:', err);
    // Fallback về cách cũ nếu server lỗi
    if (typeof tk_submit_all === 'function') tk_submit_all();
  }
}

/* Gắn “thử server trước, lỗi thì client” cho nút Submit khi ở TRAKE */
(function hookTrakeSubmit() {
  document.addEventListener('DOMContentLoaded', () => {
    const _rebind = window.rebindActionsForMode;
    if (typeof _rebind === 'function') {
      window.rebindActionsForMode = function() {
        _rebind();
        if (getMode() !== 'trake') return;
        const btn = document.getElementById('btnSubmitCSV');
        if (!btn || btn.__trake_server_hooked) return;
        btn.__trake_server_hooked = true;
        btn.addEventListener('click', (e) => {
          e.stopImmediatePropagation();
          e.preventDefault();
          tk_submit_all_server();
        }, { capture: true });
      };
    }
  });
})();

/* ------------------------------------------------------------------
   Replace "export CSV" submit with direct API submit (KIS / QA / TRAKE)
   - Uses submitViaAPI already defined above
   - Intercepts btnSubmit click (capture) to prevent older handlers
------------------------------------------------------------------ */

async function kis_submit_api() {
  const rows = kis_rows_get();
  if (!rows.length) return alert("Chưa có dòng nào (KIS).");

  // Lấy thời gian hiện tại (giây) từ videoPlayer nếu có
  const videoEl = document.getElementById('videoPlayer');
  const curTime = videoEl ? (videoEl.currentTime || 0) : 0;

  // Chuyển sang mili-giây
  const startMs = Math.round(curTime * 1000);
  const endMs = startMs; // khoảng 0.5s

  const r = rows[0]; // lấy dòng đầu tiên (chỉ 1 dòng được phép)
  const payload = {
    answerSets: [{
      answers: [{
        mediaItemName: r.vcode,
        start: startMs,
        end: endMs
      }]
    }]
  };

  console.log("▶️ Submitting KIS payload:", payload);
  await submitViaAPI("KIS", payload);
}

async function qa_submit_api() {
  const rows = qa_rows_get();
  if (!rows.length) return alert("Chưa có dòng nào (QA).");

  // Lấy thời gian hiện tại (giây → mili-giây)
  const videoEl = document.getElementById('videoPlayer');
  const curTime = videoEl ? (videoEl.currentTime || 0) : 0;
  const ms = Math.round(curTime * 1000);

  const r = rows[0];
  // Theo hướng dẫn BTC: QA-<ANSWER>-<VIDEO>-<TIME(ms)>
  const formattedText = `QA-${r.answer}-${r.video}-${ms}`;
  const payload = {
    answerSets: [{
      answers: [{ text: formattedText }]
    }]
  };

  console.log("▶️ Submitting QA payload:", payload);
  await submitViaAPI("QA", payload);
}

async function trake_submit_api() {
  const rows = tk_rows_get();
  if (!rows.length) return alert("Chưa có dòng nào (TRAKE).");

  const r = rows[0];
  const formattedText = `TR-${r.video}-${r.frames.join(",")}`; // text: `TR-${r.video}-${r.frames.join(",")}`
  const payload = {
    answerSets: [{
      answers: [{ text: formattedText }]
    }]
  };

  console.log("▶️ Submitting TRAKE payload:", payload);
  await submitViaAPI("TRAKE", payload);
}

/* Intercept existing Submit button and call API submit instead.
   Use capture & stopImmediatePropagation so older listeners won't run. */
document.addEventListener('DOMContentLoaded', () => {
  const btnSubmit = document.getElementById('btnSubmitCSV');
  if (!btnSubmit) return;
  if (btnSubmit.__api_submit_hooked) return;
  btnSubmit.__api_submit_hooked = true;

  btnSubmit.addEventListener('click', (e) => {
    // Always intercept to prefer API submission
    e.stopImmediatePropagation();
    e.preventDefault();

    const mode = (typeof getMode === 'function') ? getMode() : (localStorage.getItem('__MODE_KEY')||'kis');
    if (mode === 'kis')   return kis_submit_api();
    if (mode === 'qa')    return qa_submit_api();
    if (mode === 'trake') return trake_submit_api();

    alert('⚠️ Hãy chọn một mode hợp lệ: KIS / Q&A / TRAKE.');
  }, { capture: true });
});
/* ============================================================
 * XEM TRƯỚC (PREVIEW) PAYLOAD TRƯỚC KHI GỬI API
 * ============================================================ */
function buildKisPayload() {
  const rows = kis_rows_get();
  if (!rows.length) return null;

  const videoEl = document.getElementById('videoPlayer');
  const curTime = videoEl ? (videoEl.currentTime || 0) : 0;
  const startMs = Math.round(curTime * 1000);
  const endMs = startMs;

  const r = rows[0];
  return {
    answerSets: [{
      answers: [{
        mediaItemName: r.vcode,
        start: startMs,
        end: endMs
      }]
    }]
  };
}

function buildQaPayload() {
  const rows = qa_rows_get();
  if (!rows.length) return null;
  const videoEl = document.getElementById('videoPlayer');
  const curTime = videoEl ? (videoEl.currentTime || 0) : 0;
  const ms = Math.round(curTime * 1000);
  const r = rows[0];
  return {
    answerSets: [{
      answers: [{
        text: `QA-${r.answer}-${r.video}-${ms}`
      }]
    }]
  };
}

function buildTrakePayload() {
  const rows = tk_rows_get();
  if (!rows.length) return null;
  const r = rows[0];
  return {
    answerSets: [{
      answers: [{
        text: `TR-${r.video}-${r.frames.join(",")}`
      }]
    }]
  };
}

/* Khi bấm Preview */
document.addEventListener('DOMContentLoaded', () => {
  const btnPreview = document.getElementById('btnPreviewAPI');
  if (!btnPreview) return;
  btnPreview.addEventListener('click', () => {
    const mode = (typeof getMode === 'function') ? getMode() : 'kis';
    let payload = null;
    if (mode === 'kis') payload = buildKisPayload();
    else if (mode === 'qa') payload = buildQaPayload();
    else if (mode === 'trake') payload = buildTrakePayload();

    if (!payload) return alert('⚠️ Không có dữ liệu để xem trước.');

    // Hiển thị hộp thoại JSON đẹp
    const jsonText = JSON.stringify(payload, null, 2);
    console.log("📦 Preview payload:", payload);

    const win = window.open('', '_blank', 'width=600,height=500,scrollbars,resizable');
    win.document.write(`
      <html><head><title>Preview ${mode.toUpperCase()} Payload</title></head>
      <body style="font-family: monospace; background: #111; color: #0f0; padding: 1em;">
        <h3>${mode.toUpperCase()} Payload Preview</h3>
        <pre>${jsonText.replace(/[<>&]/g, s => ({
          '<':'&lt;', '>':'&gt;', '&':'&amp;'
        }[s]))}</pre>
        <button onclick="window.close()" style="margin-top:1em;">Close</button>
      </body></html>
    `);
    win.document.close();
  });
});
async function searchOCRQuery() {
  const q = document.getElementById("ocrQuery").value.trim();
  if (!q) {
    alert("Vui lòng nhập từ khóa OCR!");
    return;
  }

  // Chuyển sang trang /ocrsearch như /textsearch
  window.location.href = `/ocrsearch?textquery=${encodeURIComponent(q)}`;
}

document.getElementById("btnSearchOCR").addEventListener("click", async () => {
  const q = document.getElementById("ocrQuery").value.trim();
  if (!q) return alert("Vui lòng nhập từ khóa OCR!");

  const resultDiv = document.getElementById("ocrResults");
  resultDiv.innerHTML = `<p>🔎 Đang tìm kiếm từ khóa: <b>${q}</b>...</p>`;

  try {
    const res = await fetch(`/search_ocr?q=${encodeURIComponent(q)}`);
    const data = await res.json();

    if (data.error) {
      resultDiv.innerHTML = `<p style="color:red">${data.error}</p>`;
      return;
    }

    if (data.total === 0) {
      resultDiv.innerHTML = `<p>❌ Không tìm thấy kết quả cho "${q}".</p>`;
      return;
    }

    let html = `<p>✅ Tìm thấy ${data.total} khung hình chứa "${q}":</p>`;
    html += `<div class="grid grid-cols-5 gap-2 mt-2">`;

    for (const item of data.results) {
      html += `
        <div class="p-1 border rounded shadow hover:scale-105 transition">
          <img src="${item.img}" alt="${item.key}" class="rounded mb-1">
          <p class="text-xs">${item.key}</p>
          <p class="text-[10px] text-gray-500">${item.text}</p>
        </div>`;
    }
    html += "</div>";
    resultDiv.innerHTML = html;

  } catch (err) {
    console.error(err);
    resultDiv.innerHTML = `<p style="color:red">Lỗi khi tìm kiếm OCR!</p>`;
  }
});
function submitSearch() {
  const q = document.getElementById("textquery").value.trim();
  const type = document.querySelector('input[name="search_type"]:checked').value;
  if (!q) return false;

  // Nếu người dùng chọn “OCR” thì chuyển hướng sang /ocrsearch
  if (type === "ocr") {
    window.location.href = `/ocrsearch?textquery=${encodeURIComponent(q)}`;
  } else {
    window.location.href = `/textsearch?textquery=${encodeURIComponent(q)}&search_type=${type}`;
  }
  return false; // chặn form submit mặc định
}


