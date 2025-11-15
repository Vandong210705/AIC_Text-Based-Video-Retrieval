# utils/object_index.py
# ===============================================================
# CHỈ THÊM FILE MỚI
# - Đọc toàn bộ các JSON object detection (imgid -> [detections])
# - Tạo chỉ mục để lọc theo class, score, vùng bbox và kích thước
# - Cung cấp .search() trả về danh sách imgid thỏa điều kiện
# ===============================================================
from __future__ import annotations
import os, json, glob
from collections import defaultdict
from typing import Dict, List, Tuple, Any, Set

# Mô tả 1 detection: {"class": str, "score": float, "bbox": [x1,y1,x2,y2] (0..1)}
Det = Dict[str, Any]

class ObjectIndex:
    _instance = None  # Singleton để không build nhiều lần

    @staticmethod
    def instance(data_dir: str) -> "ObjectIndex":
        # Lấy 1 instance duy nhất theo thư mục dữ liệu
        if ObjectIndex._instance is None:
            ObjectIndex._instance = ObjectIndex(data_dir)
        return ObjectIndex._instance

    def __init__(self, data_dir: str):
        # -------------------------------------------------------
        # Khởi tạo: đọc tất cả *.json trong data_dir
        # Kỳ vọng JSON: { "<imgid>": [ {class, score, bbox}, ... ], ... }
        # -------------------------------------------------------
        self.data_dir = data_dir
        self.img_to_dets: Dict[str, List[Det]] = {}
        self.class_to_imgs: Dict[str, Set[str]] = defaultdict(set)

        for path in glob.glob(os.path.join(self.data_dir, "*.json")):
            try:
                with open(path, "r", encoding="utf-8") as f:
                    data = json.load(f)
                for imgid, dets in data.items():
                    self.img_to_dets.setdefault(imgid, [])
                    for d in dets:
                        cls = d.get("class") or d.get("name") or d.get("label")
                        score = float(d.get("score", d.get("confidence", 0.0)))
                        bbox = d.get("bbox") or d.get("box")
                        if not cls:
                            continue
                        self.img_to_dets[imgid].append({"class": cls, "score": score, "bbox": bbox})
                        self.class_to_imgs[cls].add(imgid)
            except Exception as e:
                print(f"[ObjectIndex] WARN cannot read {path}: {e}")

        self.classes: List[str] = sorted(self.class_to_imgs.keys())

    def list_classes(self) -> List[str]:
        # Trả về danh sách class duy nhất (dùng cho UI nếu cần)
        return self.classes

    def _bbox_pass(self, det: Det,
                   region: Tuple[float,float,float,float] | None,
                   min_area: float | None,
                   max_area: float | None) -> bool:
        # Kiểm tra bbox theo vùng (L,T,R,B) và area tương đối
        if region is None and min_area is None and max_area is None:
            return True
        bbox = det.get("bbox")
        if not bbox:
            return False
        x1,y1,x2,y2 = bbox
        # check giao vùng
        if region:
            L,T,R,B = region
            iL = max(L, x1); iT = max(T, y1); iR = min(R, x2); iB = min(B, y2)
            if iR <= iL or iB <= iT:
                return False
        # check diện tích
        w = max(0.0, x2 - x1); h = max(0.0, y2 - y1); area = w*h
        if (min_area is not None and area < min_area):
            return False
        if (max_area is not None and area > max_area):
            return False
        return True

    def search(self,
               classes: List[str],
               mode: str = "AND",                  # "AND" hoặc "OR"
               min_score: float = 0.0,
               per_class_min_count: Dict[str,int] | None = None,
               per_class_max_count: Dict[str,int] | None = None,
               region: Tuple[float,float,float,float] | None = None,
               min_area: float | None = None,
               max_area: float | None = None) -> List[str]:
        # -------------------------------------------------------
        # Lọc danh sách ảnh theo điều kiện object
        # - mode AND: phải có đủ mọi class (>= min_count từng class)
        # - mode OR : có ít nhất 1 class đạt min_count
        # -------------------------------------------------------
        per_class_min_count = per_class_min_count or {}
        per_class_max_count = per_class_max_count or {}

        # Ứng viên ban đầu theo class
        if not classes:
            candidates: Set[str] = set(self.img_to_dets.keys())
        elif mode.upper() == "AND":
            sets = [self.class_to_imgs.get(c, set()) for c in classes]
            candidates = set.intersection(*sets) if sets else set()
        else:
            candidates = set()
            for c in classes:
                candidates |= self.class_to_imgs.get(c, set())

        results: List[str] = []
        for imgid in candidates:
            dets = self.img_to_dets.get(imgid, [])
            filtered = [d for d in dets
                        if d.get("score", 0.0) >= min_score
                        and self._bbox_pass(d, region, min_area, max_area)]

            if classes:
                counts = defaultdict(int)
                for d in filtered:
                    if d["class"] in classes:
                        counts[d["class"]] += 1

                if mode.upper() == "AND":
                    ok = True
                    for c in classes:
                        need = per_class_min_count.get(c, 1)
                        if counts.get(c,0) < need:
                            ok = False; break
                        mx = per_class_max_count.get(c, None)
                        if mx is not None and counts.get(c,0) > mx:
                            ok = False; break
                    if not ok: continue
                else:
                    ok_any = False
                    for c in classes:
                        need = per_class_min_count.get(c, 1)
                        if counts.get(c,0) >= need:
                            mx = per_class_max_count.get(c, None)
                            if mx is not None and counts.get(c,0) > mx:
                                continue
                            ok_any = True; break
                    if not ok_any: continue

            results.append(imgid)

        return results
