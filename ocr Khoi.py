
import easyocr
import torch
import unicodedata
import json
import time
import gc
from pathlib import Path
from tqdm import tqdm

# 1️⃣ Hàm bỏ dấu tiếng Việt
def remove_vietnamese_tone(text):
    """Loại bỏ toàn bộ dấu tiếng Việt, giữ lại ký tự Latin cơ bản."""
    nfkd = unicodedata.normalize('NFD', text)
    return ''.join([c for c in nfkd if not unicodedata.combining(c)])

# 2️⃣ Kiểm tra GPU
use_gpu = torch.cuda.is_available()
print(f"🚀 CUDA khả dụng: {use_gpu}")
if use_gpu:
    print(f"🧠 GPU đang dùng: {torch.cuda.get_device_name(0)}")
else:
    print("⚠️ Không có GPU — sẽ chạy CPU (an toàn, không lỗi cuDNN).")

# 3️⃣ Khởi tạo EasyOCR (GPU nếu có, ngược lại dùng CPU)
reader = easyocr.Reader(['vi', 'en'], gpu=use_gpu, verbose=False)
print("✅ EasyOCR model đã sẵn sàng.\n")

# 4️⃣ Thư mục gốc chứa toàn bộ keyframes
root_dir = Path("data\keyframes\Keyframes_L25")

if not root_dir.exists():
    raise FileNotFoundError(f"❌ Không tìm thấy thư mục: {root_dir.resolve()}")

# 5️⃣ Tìm tất cả thư mục con kiểu Kxx_Vyyy
subfolders = sorted([p for p in root_dir.glob("*") if p.is_dir()])
print(f"📂 Phát hiện {len(subfolders)} thư mục keyframes cần OCR.\n")

# 6️⃣ OCR toàn bộ thư mục
ocr_all = {}
total_images = 0
total_time = 0.0

for folder in subfolders:
    image_files = sorted(list(folder.glob("*.jpg")))
    if not image_files:
        continue

    print(f"🔹 Đang xử lý {len(image_files)} ảnh trong {folder.name}...")
    for img_path in tqdm(image_files, desc=f"OCR {folder.name}", ncols=100, colour='green'):
        start = time.perf_counter()
        try:
            results = reader.readtext(str(img_path), detail=1)
        except Exception as e:
            print(f"⚠️ Lỗi khi đọc {img_path.name}: {e}")
            continue
        end = time.perf_counter()
        total_time += (end - start)
        total_images += 1

        # 🔹 Gom text (bỏ dấu)
        texts_no_dau = []
        for (_, text, _) in results:
            text_no_dau = remove_vietnamese_tone(text)
            if text_no_dau.strip():
                texts_no_dau.append(text_no_dau)
        joined_text = " ".join(texts_no_dau)

        key = f"{folder.name}_{img_path.stem}"
        ocr_all[key] = joined_text

    # 🧹 Dọn RAM sau mỗi thư mục
    gc.collect()
    torch.cuda.empty_cache()

# 7️⃣ Ghi toàn bộ ra JSON
output_file = Path("OCR\ocr_all25.json")
with open(output_file, "w", encoding="utf-8") as f:
    json.dump(ocr_all, f, ensure_ascii=False, indent=2)

# 8️⃣ Thống kê kết quả
if total_images > 0:
    print(f"\n✅ Hoàn tất OCR {len(subfolders)} thư mục, {total_images} ảnh.")
    print(f"💾 Đã lưu vào: {output_file.resolve()}")
    print(f"⏱️ Tổng thời gian: {total_time:.2f}s | TB: {total_time/total_images:.2f}s/ảnh")
else:
    print("⚠️ Không tìm thấy ảnh nào để xử lý!")
