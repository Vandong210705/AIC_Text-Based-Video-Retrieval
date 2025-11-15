
@lru_cache(maxsize=512)
def load_pts_map(vcode: str):
    """
    Đọc data/map_keyframes/<vcode>.csv -> {n:int -> pts_time:float (giây)}.
    - Tìm cột 'n' (chỉ số keyframe) và 'pts_time' (thời gian giây).
    - Nếu không thấy đúng tên thì thử các alias phổ biến.
    """
    path = MAP_DIR / f"{vcode}.csv"
    if not path.exists():
        return {}

    raw = path.read_text(encoding="utf-8").replace("\r\n", "\n").replace("\r", "\n")
    rows = []
    reader = None
    for delim in (",", ";", "\t", "|"):
        try:
            reader = csv.DictReader(raw.splitlines(), delimiter=delim)
            rows = list(reader)
            if rows and reader.fieldnames:
                break
        except Exception:
            pass