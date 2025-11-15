# -*- coding: utf-8 -*-
"""
build_video_path.py — tạo data/video_path.json
- Duyệt qua thư mục chứa video gốc
- Sinh map { "VCODE": "path/to/video.mp4", ... }
- VCODE được lấy từ tên file (không có phần mở rộng)
"""

import os, json

# ================================
# (A) CẤU HÌNH
# ================================

# Thư mục gốc chứa video (chỉnh sửa theo dự án của bạn)
VIDEO_ROOT = "data/videos"

# Các đuôi mở rộng hợp lệ
VALID_EXTS = {".mp4", ".mkv", ".avi", ".mov", ".webm"}

# File JSON đầu ra
OUTPUT_JSON = "data/video_path.json"

# ================================
# (B) DUYỆT & XÂY MAP
# ================================
video_map = {}

for root, dirs, files in os.walk(VIDEO_ROOT):
    for fname in files:
        ext = os.path.splitext(fname)[1].lower()
        if ext not in VALID_EXTS:
            continue
        vcode = os.path.splitext(fname)[0]  # VD: "L21_V001.mp4" -> "L21_V001"
        rel_path = os.path.relpath(os.path.join(root, fname), ".")
        # Lưu ánh xạ: VCODE -> relative path
        video_map[vcode] = rel_path

# ================================
# (C) GHI RA JSON
# ================================
os.makedirs(os.path.dirname(OUTPUT_JSON), exist_ok=True)
with open(OUTPUT_JSON, "w", encoding="utf-8") as f:
    json.dump(video_map, f, ensure_ascii=False, indent=2)

print(f"Đã tạo {OUTPUT_JSON} với {len(video_map)} mục.")
