import faiss
print("FAISS version:", faiss.__version__)
print("FAISS GPU count:", faiss.get_num_gpus())
if faiss.get_num_gpus() > 0:
    print("✅ FAISS GPU detected and ready!")
else:
    print("⚠️ FAISS did not detect any GPU (CPU mode only).")
PY