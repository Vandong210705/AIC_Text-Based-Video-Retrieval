# -*- coding: utf-8 -*-
"""
build_image_path_v2.py — Tạo/Merge file data/image_path.json
------------------------------------------------------------
- Quét thư mục keyframes, ánh xạ ảnh -> imgid chuẩn
- Hỗ trợ cả 2 dạng tên file: "086.jpg" (3 chữ số) và "000431.jpg" (6 chữ số)
- Đảm bảo khóa theo format chuẩn: "<VCODE>_<n:06d>"
- Đường dẫn ảnh giữ nguyên (relative path), không đổi tên file gốc
- Nếu image_path.json đã tồn tại -> merge thêm, không xóa dữ liệu cũ
"""

import os
import json
import re
from typing import Dict, Optional

# ================================
# (A) CẤU HÌNH
# ================================

# Các gốc keyframes cần quét (chỉnh theo dataset của bạn)
KEYFRAME_ROOTS = [
    "data/keyframes",  # ví dụ: data/keyframes/Keyframes_L26/L26_V327/086.jpg
    "keyframes",       # ví dụ: keyframes/K01_V022/000431.jpg
]

# Đuôi ảnh hợp lệ
VALID_EXTS = {".jpg", ".jpeg", ".png", ".webp"}

# File JSON đầu ra
OUTPUT_JSON = "data/image_pathv2.json"

# ================================
# (B) HÀM TIỆN ÍCH
# ================================

def is_image_file(fname: str) -> bool:
    """Kiểm tra có phải ảnh hợp lệ không."""
    return os.path.splitext(fname)[1].lower() in VALID_EXTS

def extract_n_from_filename(stem: str) -> Optional[int]:
    """
    Lấy số n từ tên file (không extension).
    - "086" -> 86, "000431" -> 431
    - "frame_000431" -> 431
    """
    if stem.isdigit():
        return int(stem)
    m = re.search(r"(\d+)", stem)
    if m:
        return int(m.group(1))
    return None

def extract_vcode_from_dir(dir_path: str) -> Optional[str]:
    """
    Lấy VCODE từ thư mục cha chứa ảnh.
    Ví dụ: ".../L26_V327/086.jpg" -> "L26_V327"
    """
    v = os.path.basename(dir_path)
    if "_" in v and re.fullmatch(r"[A-Za-z0-9_]+", v):
        return v
    return None

# ================================
# (C) THU THẬP MAPPING
# ================================

def collect_image_map() -> Dict[str, str]:
    """
    Quét toàn bộ keyframes và sinh dict:
        "<VCODE>_<n:06d>" -> "relative/path/to/file.jpg"
    """
    mapping: Dict[str, str] = {}

    for root in KEYFRAME_ROOTS:
        if not os.path.isdir(root):
            continue

        for dirpath, _, files in os.walk(root):
            vcode = extract_vcode_from_dir(dirpath)
            for fname in files:
                if not is_image_file(fname):
                    continue

                stem, _ = os.path.splitext(fname)
                n = extract_n_from_filename(stem)
                if vcode is None or n is None:
                    continue

                # Khóa chuẩn: luôn pad 6 số
                imgid = f"{vcode}_{n:06d}"
                rel = os.path.relpath(os.path.join(dirpath, fname), ".")

                mapping[imgid] = rel
    return mapping

# ================================
# (D) GHI/MERGE JSON
# ================================

def main():
    new_map = collect_image_map()
    os.makedirs(os.path.dirname(OUTPUT_JSON), exist_ok=True)

    # Đọc map cũ nếu có
    old_map: Dict[str, str] = {}
    if os.path.exists(OUTPUT_JSON):
        try:
            with open(OUTPUT_JSON, "r", encoding="utf-8") as f:
                old_map = json.load(f)
                if not isinstance(old_map, dict):
                    old_map = {}
        except Exception:
            old_map = {}

    # Merge (ưu tiên dữ liệu mới)
    old_map.update(new_map)

    with open(OUTPUT_JSON, "w", encoding="utf-8") as f:
        json.dump(old_map, f, ensure_ascii=False, indent=2)

    print(f"[OK] Đã tạo {OUTPUT_JSON} với {len(old_map)} mục")
    for k in list(new_map.keys())[:5]:
        print("   ", k, "->", new_map[k])

if __name__ == "__main__":
    main()
