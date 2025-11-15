import os
import numpy as np

# Thư mục chứa file .npy
root_dir = "data/clip_features"

for folder, subfolders, files in os.walk(root_dir):
    for file in files:
        if file.endswith(".npy"):
            file_path = os.path.join(folder, file)
            print(f"\n📂 File: {file_path}")
            
            try:
                arr = np.load(file_path)
                print(f"Shape: {arr.shape}")
                print(f"Dtype: {arr.dtype}")
                print("Preview:", arr[:])
            except Exception as e:
                print(f"❌ Lỗi khi đọc file: {e}")
