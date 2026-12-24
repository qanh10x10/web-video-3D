import json
import os
import unicodedata

PROJ_DIR = r"C:\Users\PC\Desktop\OutSources\Git\web-video-3D\clip-golden-bridge"
ASSETS_DIR = os.path.join(PROJ_DIR, "assets")

# (start, end, speaker, text) — total duration 76.0s
BEATS = [
    (0.60, 6.80, "Yuki", "Ren ơi nhìn kìa! Chúng ta đang đi bộ ngay trên lòng bàn tay của một vị thần khổng lồ giữa tầng mây luôn đó!"),
    (7.30, 15.20, "Ren", "Trời ơi, nhìn đôi bàn tay đá rêu phong trồi lên từ sườn núi thế này... trông y hệt cảnh vị thần Celestial Tiamut thức tỉnh trong phim Eternals của Marvel luôn!"),
    (15.70, 22.40, "Yuki", "Chuẩn luôn! Nhưng đây không phải kỹ xảo Hollywood đâu, mà là Cầu Vàng nổi tiếng ở Bà Nà Hills, Đà Nẵng, Việt Nam đó!"),
    (22.90, 30.20, "Ren", "Ở độ cao hơn một nghìn bốn trăm mét so với mực nước biển, đứng đây cảm giác như đang bước trên một dải lụa vàng vắt ngang lưng chừng trời vậy."),
    (30.70, 39.40, "Yuki", "Bạn có biết câu chuyện phía sau không? Kiến trúc sư đã thiết kế cây cầu dài một trăm năm mươi mét này như sợi chỉ vàng được rút ra từ lòng núi bởi đôi bàn tay của vị Thần Núi."),
    (39.90, 47.60, "Ren", "Hèn gì bề mặt bàn tay được làm giả đá cổ với đầy vết nứt và rêu phong... nhìn cứ như nó đã nằm ở đỉnh Bà Nà này hàng ngàn năm rồi ấy!"),
    (48.10, 56.00, "Yuki", "Kể từ khi mở cửa năm hai nghìn không trăm mười tám, Cầu Vàng lập tức gây sốt toàn cầu, lọt top những cây cầu đi bộ ấn tượng nhất thế giới do tạp chí TIME bình chọn."),
    (56.50, 62.60, "Ren", "Nếu đạo diễn phim Eternals mà đến Đà Nẵng sớm hơn một chút, có khi họ đã quay cảnh kết phim ngay tại đây luôn rồi không chừng!"),
    (63.10, 69.20, "Yuki", "Thật sự luôn! Nắng hoàng hôn chiếu lên lớp lan can mạ vàng, mây bay dưới chân, còn phía xa là cáp treo lướt qua rừng núi... đẹp như bước vào thế giới điện ảnh."),
    (69.70, 74.60, "Ren", "Việt Nam đúng là biết cách khiến du khách phải trầm trồ. Nếu có dịp đến Đà Nẵng, nhất định phải một lần đặt chân lên Cầu Vàng lúc hoàng hôn này nhé!"),
]


def strip_accents(s):
    s = s.replace("đ", "d").replace("Đ", "D")
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")


def word_to_viseme(word):
    w = strip_accents(word.lower())
    if not w:
        return "X"
    if w[0] in ("m", "b", "p"):
        return "A"
    if any(ch in w for ch in ("a",)):
        return "D"
    if any(ch in w for ch in ("o",)):
        return "E"
    if any(ch in w for ch in ("u",)):
        return "F"
    if any(ch in w for ch in ("e", "i", "y")):
        return "B" if len(w) <= 3 else "C"
    return "C"


def build_cues():
    cues = []
    cursor = 0.0
    for start, end, speaker, text in BEATS:
        if start > cursor:
            cues.append({"start": round(cursor, 3), "end": round(start, 3), "value": "X"})
        words = [w.strip(".,!?:;\"'()") for w in text.split() if w.strip(".,!?:;\"'()")]
        dur = max(0.2, end - start)
        step = dur / max(1, len(words))
        t = start
        for w in words:
            v = word_to_viseme(w)
            t_next = min(end, t + step)
            cues.append({"start": round(t, 3), "end": round(t_next, 3), "value": v})
            t = t_next
        cursor = end
    if cursor < 76.0:
        cues.append({"start": round(cursor, 3), "end": 76.0, "value": "X"})
    return cues


def main():
    os.makedirs(ASSETS_DIR, exist_ok=True)
    total_dur = 76.0
    captions = [
        {"start": s, "end": e, "speaker": sp, "text": txt}
        for s, e, sp, txt in BEATS
    ]

    with open(os.path.join(ASSETS_DIR, "dialogue_meta.json"), "w", encoding="utf-8") as f:
        json.dump({"total_duration": total_dur, "lines": captions}, f, ensure_ascii=False, indent=2)

    cues = build_cues()
    with open(os.path.join(ASSETS_DIR, "lipsync_cues.json"), "w", encoding="utf-8") as f:
        json.dump({"metadata": {"duration": total_dur}, "mouthCues": cues}, f, ensure_ascii=False, indent=2)

    studio_project = {
        "meta": {
            "title": "Cau Vang Da Nang - PS2 Retro Story",
            "theme": "ps2",
            "aspect_ratio": "16:9",
            "width": 1280,
            "height": 720,
            "fps": 24,
            "duration": total_dur,
        },
        "captions": captions,
    }
    with open(os.path.join(PROJ_DIR, "studio_data.js"), "w", encoding="utf-8") as f:
        f.write("window.STUDIO_PROJECT = " + json.dumps(studio_project, ensure_ascii=False, indent=2) + ";\n")

    print(f"Generated {len(captions)} captions, {len(cues)} mouthCues, duration={total_dur}s")


if __name__ == "__main__":
    main()
