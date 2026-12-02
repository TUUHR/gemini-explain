# מצייר את סמלי התוסף (16/32/48/128) — כוכב ארבע-קצוות בצבעי Gemini על ריבוע מעוגל תכלת עדין.
# הרצה: python make_icons.py
import math, pathlib
from PIL import Image, ImageDraw, ImageFilter

D = pathlib.Path(__file__).parent
S = 1024  # ציור בגודל גדול ואז הקטנה — קצוות חלקים

def lerp(a, b, t): return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))

def gradient(size, stops):
    g = Image.new("RGB", (size, size))
    px = g.load()
    for y in range(size):
        for x in range(size):
            t = (x + y) / (2 * size - 2)  # אלכסון
            for i in range(len(stops) - 1):
                if stops[i][0] <= t <= stops[i + 1][0]:
                    u = (t - stops[i][0]) / (stops[i + 1][0] - stops[i][0]); px[x, y] = lerp(stops[i][1], stops[i + 1][1], u); break
    return g

def star(cx, cy, R, r, n=4, steps=40):
    # כוכב עם צדדים קעורים (כמו הסמל של Gemini)
    pts = []
    for k in range(n):
        a0 = -math.pi / 2 + k * 2 * math.pi / n
        a1 = a0 + 2 * math.pi / n
        tip0 = (cx + R * math.cos(a0), cy + R * math.sin(a0))
        tip1 = (cx + R * math.cos(a1), cy + R * math.sin(a1))
        for s in range(steps):
            t = s / steps
            # עקומת בזייה ריבועית שנמשכת אל המרכז
            x = (1 - t) ** 2 * tip0[0] + 2 * (1 - t) * t * (cx + r * math.cos((a0 + a1) / 2)) + t ** 2 * tip1[0]
            y = (1 - t) ** 2 * tip0[1] + 2 * (1 - t) * t * (cy + r * math.sin((a0 + a1) / 2)) + t ** 2 * tip1[1]
            pts.append((x, y))
    return pts

img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
# רקע: ריבוע מעוגל תכלת עדין עם מסגרת דקה
bg = Image.new("RGBA", (S, S), (0, 0, 0, 0))
m = 40
ImageDraw.Draw(bg).rounded_rectangle([m, m, S - m, S - m], radius=230, fill=(238, 243, 253, 255), outline=(160, 190, 245, 255), width=34)
img.alpha_composite(bg)
# הכוכב בצבעי Gemini, עם הילה רכה מאחוריו
grad = gradient(S // 4, [(0, (66, 133, 244)), (0.55, (155, 114, 203)), (1, (217, 101, 112))]).resize((S, S), Image.BICUBIC)
mask = Image.new("L", (S, S), 0)
ImageDraw.Draw(mask).polygon(star(S / 2, S / 2, 380, 75), fill=255)
glow = mask.filter(ImageFilter.GaussianBlur(40)).point(lambda v: int(v * 0.35))
halo = Image.new("RGBA", (S, S), (155, 114, 203, 0)); halo.putalpha(glow)
img.alpha_composite(halo)
st = grad.convert("RGBA"); st.putalpha(mask)
img.alpha_composite(st)

for n in (16, 32, 48, 128):
    img.resize((n, n), Image.LANCZOS).save(D / f"icon{n}.png")
img.resize((512, 512), Image.LANCZOS).save(D / "icon-preview.png")
print("ok")
