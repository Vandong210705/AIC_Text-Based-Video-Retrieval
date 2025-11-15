# -*- coding: utf-8 -*-
"""
Kiểm tra thiếu keyframes dựa trên map_keyframes CSV.
- Đầu vào mặc định:
    data/
      map_keyframes/<VCODE>.csv        # cột: n, pts_time, fps, frame_idx
      keyframes/Keyframes_<PREFIX>/<VCODE>/*.jpg|jpeg|png|webp
      image_path.json                  # (tùy chọn) "<VCODE>_<n>" -> relative path
- Đầu ra:
    reports/missing_keyframes_YYYYmmdd_HHMMSS.csv   # vcode, n, expected_dir, note
    reports/orphan_keyframes_YYYYmmdd_HHMMSS.csv    # vcode, n_from_filename, file_path
"""

import os
import re
import csv
import json
import argparse
from datetime import datetime
from pathlib import Path

# -----------------------
# Cấu hình thư mục
# -----------------------
DATA_DIR = Path("data")
MAP_DIR = DATA_DIR / "map_keyframes"
KF_ROOT = DATA_DIR / "keyframes"
IMAGE_PATH_JSON = DATA_DIR / "image_path.json"
REPORTS_DIR = Path("reports")

ALLOWED_EXTS = {".jpg", ".jpeg", ".png", ".webp"}

# -----------------------
# Tiện ích chung
# -----------------------
def vcode_to_prefix(vcode: str) -> str:
    # "L21_V001" -> "L21"
    return vcode.split("_", 1)[0] if "_" in vcode else vcode

def parse_n_from_filename(stem: str):
    # Lấy tất cả chữ số, interpret thành int nếu có
    # Ví dụ: "000098" -> 98 ; "098" -> 98 ; "20" -> 20 ; "img_000123" -> 123
    m = re.findall(r"\d+", stem)
    if not m:
        return None
    try:
        return int(m[-1])
    except ValueError:
        return None

def read_expected_ns_from_csv(csv_path: Path):
    expected = set()
    with csv_path.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        # chấp nhận variant tên cột: 'n' hoặc 'N'
        cols = [c.strip().lower() for c in reader.fieldnames or []]
        if "n" not in cols:
            raise ValueError(f"{csv_path} thiếu cột 'n'")
        for row in reader:
            try:
                n_val = int(str(row.get("n") or row.get("N")).strip())
                expected.add(n_val)
            except Exception:
                continue
    return expected

def list_present_ns_and_files(kf_dir: Path):
    present_ns = set()
    file_map = {}  # n -> file path (ưu tiên 1 file/n)
    if not kf_dir.exists():
        return present_ns, file_map
    for p in kf_dir.iterdir():
        if p.is_file() and p.suffix.lower() in ALLOWED_EXTS:
            n = parse_n_from_filename(p.stem)
            if n is not None:
                present_ns.add(n)
                # nếu trùng n nhiều file, giữ cái đầu tiên
                file_map.setdefault(n, p)
    return present_ns, file_map

def load_image_path_json():
    if IMAGE_PATH_JSON.exists():
        try:
            with IMAGE_PATH_JSON.open("r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            return {}
    return {}

# -----------------------
# Core
# -----------------------
def check_one_vcode(vcode: str, image_map: dict, writer_missing, writer_orphan):
    prefix = vcode_to_prefix(vcode)
    kf_dir = KF_ROOT / f"Keyframes_{prefix}" / vcode
    csv_path = MAP_DIR / f"{vcode}.csv"

    note_base = ""
    if not csv_path.exists():
        note_base = "CSV NOT FOUND"
        # ghi toàn bộ ảnh hiện có là orphan (không có CSV để so)
        present_ns, file_map = list_present_ns_and_files(kf_dir)
        for n in sorted(present_ns):
            writer_orphan.writerow({"vcode": vcode, "n": n, "file_path": str(file_map[n])})
        return {
            "vcode": vcode, "exists_csv": False, "exists_dir": kf_dir.exists(),
            "expected": 0, "present": len(present_ns) if kf_dir.exists() else 0,
            "missing": 0, "orphan": len(present_ns) if kf_dir.exists() else 0
        }

    # Read expected n from CSV
    expected_ns = read_expected_ns_from_csv(csv_path)
    present_ns, file_map = list_present_ns_and_files(kf_dir)

    missing = sorted(expected_ns - present_ns)
    orphan = sorted(present_ns - expected_ns)

    # Ghi missing
    for n in missing:
        # cố gắng gợi ý expected_dir để bạn dễ tra
        writer_missing.writerow({
            "vcode": vcode,
            "n": n,
            "expected_dir": str(kf_dir),
            "note": note_base or "missing_by_csv"
        })

    # Ghi orphan
    for n in orphan:
        writer_orphan.writerow({
            "vcode": vcode,
            "n": n,
            "file_path": str(file_map.get(n, "")),
        })

    # Kiểm tra chéo image_path.json nếu có
    # Nếu có key "<VCODE>_<n>" mà file không tồn tại → cũng coi như missing (thiếu file thật)
    if image_map:
        for n in sorted(expected_ns):
            key = f"{vcode}_{n}"
            rel = image_map.get(key)
            if rel:
                p = Path(rel)
                # nếu đường dẫn trong json là relative, resolve theo repo root
                if not p.is_absolute():
                    p = Path(".") / rel
                if not p.exists():
                    writer_missing.writerow({
                        "vcode": vcode,
                        "n": n,
                        "expected_dir": str(kf_dir),
                        "note": "image_path.json_broken"
                    })

    return {
        "vcode": vcode, "exists_csv": True, "exists_dir": kf_dir.exists(),
        "expected": len(expected_ns), "present": len(present_ns),
        "missing": len(missing), "orphan": len(orphan)
    }

def main():
    parser = argparse.ArgumentParser(description="Check missing keyframes vs map_keyframes CSV.")
    parser.add_argument("--vcode", type=str, default=None, help="Chỉ kiểm tra 1 VCODE (ví dụ: L21_V001)")
    args = parser.parse_args()

    REPORTS_DIR.mkdir(parents=True, exist_ok=True)

    ts = datetime.now().strftime("%Y%m%d_%H%M%S")
    missing_csv = REPORTS_DIR / f"missing_keyframes_{ts}.csv"
    orphan_csv = REPORTS_DIR / f"orphan_keyframes_{ts}.csv"

    image_map = load_image_path_json()

    vcodes = []
    if args.vcode:
        vcodes = [args.vcode]
    else:
        # gom tất cả VCODE từ thư mục map_keyframes/*.csv
        if not MAP_DIR.exists():
            print(f"[!] Không tìm thấy thư mục {MAP_DIR}")
            return
        for p in MAP_DIR.glob("*.csv"):
            vcodes.append(p.stem)

    total_expected = total_present = total_missing = total_orphan = 0
    stats = []

    with missing_csv.open("w", encoding="utf-8", newline="") as fm, \
         orphan_csv.open("w", encoding="utf-8", newline="") as fo:
        writer_m = csv.DictWriter(fm, fieldnames=["vcode", "n", "expected_dir", "note"])
        writer_o = csv.DictWriter(fo, fieldnames=["vcode", "n", "file_path"])
        writer_m.writeheader()
        writer_o.writeheader()

        for v in sorted(set(vcodes)):
            try:
                s = check_one_vcode(v, image_map, writer_m, writer_o)
                stats.append(s)
                total_expected += s["expected"]
                total_present  += s["present"]
                total_missing  += s["missing"]
                total_orphan   += s["orphan"]
                print(f"- {v}: expected={s['expected']} present={s['present']} "
                      f"missing={s['missing']} orphan={s['orphan']}")
            except Exception as e:
                print(f"[!] Lỗi xử lý {v}: {e}")

    print("\n==== TỔNG KẾT ====")
    print(f"Expected (từ CSV): {total_expected}")
    print(f"Present  (thư mục): {total_present}")
    print(f"Missing           : {total_missing}")
    print(f"Orphan (dư)       : {total_orphan}")    
    print(f"\nBáo cáo:")
    print(f"  - Missing: {missing_csv}")
    print(f"  - Orphan : {orphan_csv}")

if __name__ == "__main__":
    main()
