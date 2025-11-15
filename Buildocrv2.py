# -*- coding: utf-8 -*-
"""
ocr_to_kv_json_split.py — OCR tiếng Việt -> JSON key–value (imgid -> list strings)
- Chia dữ liệu thành 3 phần để chạy song song ở 3 terminal
- Checkpoint mỗi 500 ảnh (ghi file JSON tạm)
"""

import os, json, unicodedata
from tqdm import tqdm
import easyocr
import cv2

# ========================
# CẤU HÌNH
# ========================
IMG_DIR     = "data/keyframes"           # thư mục chứa ảnh
IMAGE_JSON  = "image_path.json"     # file map id->path
OUT_DIR     = "ocr_parts"           # thư mục chứa output
USE_GPU     = True                       # dùng GPU
LANGS       = ["vi","en"]                # ngôn ngữ OCR
PART        = 1                          # số phần (1,2,3) -> chỉnh ở mỗi terminal
N_PARTS     = 1                          # tổng số phần
CHECKPOINT  = 500                        # checkpoint mỗi 500 ảnh
# ========================

def vn_to_khong_dau_lower(s: str) -> str:
    if not s: return ""
    s = unicodedata.normalize("NFD", s)
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    s = s.replace("đ","d").replace("Đ","d")
    s = s.lower()
    return " ".join(s.split())

def norm_path(p: str) -> str:
    return os.path.normpath(p).replace("\\","/").lower()

def list_images(root: str):
    exts = {".jpg",".jpeg",".png",".bmp",".tif",".tiff",".webp"}
    out = []
    for r,_,fs in os.walk(root):
        for f in fs:
            if os.path.splitext(f)[1].lower() in exts:
                out.append(os.path.join(r,f))
    out.sort()
    return out

def ocr_chunks(reader, img_path: str):
    img = cv2.imread(img_path)
    if img is None: return []
    texts = reader.readtext(img, detail=0, paragraph=False)
    return [vn_to_khong_dau_lower(t.strip()) for t in texts if isinstance(t,str) and t.strip()]

def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    with open(IMAGE_JSON,"r",encoding="utf-8") as f:
        id2path = json.load(f)
    path2id = {norm_path(v):k for k,v in id2path.items()}

    all_imgs = list_images(IMG_DIR)
    total = len(all_imgs)
    chunk_size = (total + N_PARTS - 1) // N_PARTS
    start = (PART-1)*chunk_size
    end   = min(PART*chunk_size, total)
    imgs = all_imgs[start:end]
    print(f"[INFO] Part {PART}/{N_PARTS} xử lý {len(imgs)} ảnh ({start}..{end-1})")

    out_file = os.path.join(OUT_DIR, f"ocr_kv_part{PART}.json")
    results = {}

    # Nếu đã có checkpoint cũ thì load
    if os.path.exists(out_file):
        with open(out_file,"r",encoding="utf-8") as f:
            results = json.load(f)
        print(f"[INFO] Resume từ checkpoint, đã có {len(results)} ảnh")

    reader = easyocr.Reader(LANGS, gpu=USE_GPU)

    for i,p in enumerate(tqdm(imgs,desc=f"OCR Part{PART}",unit="img")):
        imgid = path2id.get(norm_path(p))
        if not imgid: continue
        if imgid in results:  # bỏ qua ảnh đã xử lý
            continue
        try:
            results[imgid] = ocr_chunks(reader,p)
        except Exception as e:
            tqdm.write(f"[WARN] {p}: {e}")
            results[imgid] = []

        # Checkpoint mỗi 500 ảnh mới
        if (len(results) % CHECKPOINT) == 0:
            with open(out_file,"w",encoding="utf-8") as f:
                json.dump(results,f,ensure_ascii=False,indent=2)
            print(f"[CKPT] Saved {len(results)} vào {out_file}")

    # Save cuối cùng
    with open(out_file,"w",encoding="utf-8") as f:
        json.dump(results,f,ensure_ascii=False,indent=2)
    print(f"[OK] Done Part {PART}, tổng {len(results)} ảnh")

if __name__=="__main__":
    main()
