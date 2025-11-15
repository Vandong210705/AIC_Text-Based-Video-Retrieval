# -*- coding: utf-8 -*-
"""
Build FAISS (ViT) — giữ nguyên luồng cũ, CHỈ BỔ SUNG hỗ trợ video dạng Kxx_Vyy
- Đầu vào:
    IMAGE_PATH_JSON: map ID -> path keyframe (đang có sẵn)
    VIDEO_EMB_DIR  : thư mục chứa <VCODE>.npy (VCODE = Lxx_Vyyy hoặc Kxx_Vyy)
- Đầu ra:
    FAISS index (.bin) + image_path.json (reindex 0..N-1)
"""

import os, re, json
import numpy as np
import faiss

# ========= CONFIG =========
# NOTE: Khuyến nghị dùng raw string r'...' cho Windows path để tránh escape \n, \t... (không bắt buộc)
IMAGE_PATH_JSON = "image_path.json"          # map ID -> path (bạn đã có)
VIDEO_EMB_DIR   = "data/clip_features"        # chứa các file <VIDEO>.npy
OUT_FAISS       = "faiss_normal_ViT.bin"
OUT_JSON        = "image_path.json"          # có thể ghi đè lại cho “chắc kèo”
USE_IP          = True                       # True: IndexFlatIP (cosine), False: L2
# --------------------------------------------------------------
# regex để bắt video & frame từ path keyframe
# GIỮ NGUYÊN pattern Lxx_Vyyy và THÊM pattern Kxx_Vyy (không thay thế cái cũ)
# --------------------------------------------------------------

# (giữ nguyên) strict cho Lxx
VIDEO_FRAME_RE_STRICT = re.compile(
    r"data[\\/]keyframes[\\/]Keyframes_(L\d+)[\\/](L\d+_V\d+)[\\/](\d+)\.(jpg|png|webp)$",
    re.IGNORECASE
)

# [ADD] strict cho Kxx
VIDEO_FRAME_RE_STRICT_K = re.compile(
    r"data[\\/]keyframes[\\/]Keyframes_(K\d+)[\\/](K\d+_V\d+)[\\/](\d+)\.(jpg|png|webp)$",
    re.IGNORECASE
)

# (giữ nguyên) fallback nếu map không có phần Keyframes_<bucket>
VIDEO_FRAME_RE_FALLBACK = re.compile(
    r"[\\/]([LK]\d+_V\d+)[\\/](\d+)\.(jpg|png|webp)$",
    re.IGNORECASE
)

def parse_video_frame(path):
    """
    Tách (video_code, frame_idx) từ đường dẫn ảnh keyframe.
    - Giữ nguyên nhánh Lxx
    - [ADD] Bổ sung nhánh Kxx thử trước fallback
    """
    # [ADD] Chuẩn hoá path về dấu "/" để regex ổn định giữa Win/Linux
    p = str(path).replace("\\", "/")

    # (giữ nguyên) thử strict cho Lxx
    m = VIDEO_FRAME_RE_STRICT.search(p)
    if m:
        # m.group(2) = Lxx_Vyyy, m.group(3) = frame (n hoặc frame_idx theo file ảnh)
        return m.group(2), int(m.group(3))

    # [ADD] thử strict cho Kxx
    m = VIDEO_FRAME_RE_STRICT_K.search(p)
    if m:
        # m.group(2) = Kxx_Vyyy, m.group(3) = frame
        return m.group(2), int(m.group(3))

    # (giữ nguyên) fallback cuối
    m = VIDEO_FRAME_RE_FALLBACK.search(p)
    if m:
        # m.group(1) = Lxx_Vyyy hoặc Kxx_Vyyy, m.group(2) = frame
        return m.group(1), int(m.group(2))

    # (giữ nguyên) báo lỗi nếu không parse được
    raise ValueError(f"Không parse được video/frame từ path: {path}")

def main():
    # 1) Load map ID -> path
    # (giữ nguyên) đọc JSON
    with open(IMAGE_PATH_JSON, "r", encoding="utf-8") as f:
        raw = json.load(f)

    # (giữ nguyên) keys có thể là string => ép int, sort theo ID tăng dần
    id_path_items = sorted(((int(k), v) for k, v in raw.items()), key=lambda x: x[0])

    # (giữ nguyên) cache embeddings theo video
    video_cache = {}

    X_list = []
    new_id2path = {}
    next_id = 0

    # [ADD] đếm nhanh số miss (ảnh có path nhưng thiếu vector) để báo cuối
    missing_frames = []  # list[(video, frame_idx, img_path)]

    for orig_id, img_path in id_path_items:
        # (giữ nguyên) parse video & frame
        video, frame_idx = parse_video_frame(img_path)  # frame_idx ở file ảnh là 1-based

        # (giữ nguyên) nạp embedding video nếu chưa có
        if video not in video_cache:
            emb_path = os.path.join(VIDEO_EMB_DIR, f"{video}.npy")
            if not os.path.exists(emb_path):
                raise FileNotFoundError(f"Thiếu embedding video: {emb_path}")
            E = np.load(emb_path).astype(np.float32)  # (n_frames, d)
            # [ADD] chuẩn hoá hình dạng
            if E.ndim != 2:
                raise ValueError(f"Embedding {emb_path} có shape {E.shape}, mong đợi [N,D]")
            video_cache[video] = E

        # (giữ nguyên) kiểm tra chỉ số
        E = video_cache[video]
        local_idx = frame_idx - 1  # chuyển 1-based -> 0-based

        if not (0 <= local_idx < E.shape[0]):
            # [ADD] lưu lại để báo mà không dừng toàn bộ
            missing_frames.append((video, frame_idx, img_path))
            continue

        # (giữ nguyên) gom vector
        X_list.append(E[local_idx:local_idx+1, :])  # (1, d)
        new_id2path[next_id] = img_path             # đảm bảo ID liên tiếp 0..N-1
        next_id += 1

    # 2) Ghép thành ma trận (N, D)
    if not X_list:
        raise RuntimeError("Không có frame hợp lệ nào để build FAISS (X_list trống).")
    X = np.vstack(X_list).astype(np.float32)
    print("Emb shape:", X.shape)

    # 3) Chuẩn hoá nếu dùng cosine (IP)
    if USE_IP:
        faiss.normalize_L2(X)

    # 4) Build FAISS
    D = X.shape[1]
    index = faiss.IndexFlatIP(D) if USE_IP else faiss.IndexFlatL2(D)
    index.add(X)
    faiss.write_index(index, OUT_FAISS)
    print("Wrote:", OUT_FAISS, "| ntotal =", index.ntotal)

    # 5) Ghi lại mapping (ID 0..N-1, khớp thứ tự add vào FAISS)
    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump({str(k): v for     k, v in new_id2path.items()}, f, indent=2, ensure_ascii=False)
    print("Wrote:", OUT_JSON)

    # 6) Sanity check
    scores, idx = index.search(X[0:1], k=5)
    print("Top5 of #0:", idx[0], scores[0])

    # [ADD] Báo cáo nhanh các frame bị vượt biên (có path nhưng thiếu vector)
    if missing_frames:
        print(f"[WARN] {len(missing_frames)} frame vượt biên embedding, ví dụ 5 dòng đầu:")
        for it in missing_frames[:5]:
            print("  - video:", it[0], "frame_idx:", it[1], "| path:", it[2])

if __name__ == "__main__":
    main()
