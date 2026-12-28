import re
import urllib.request

BASE = "https://raw.githubusercontent.com/alirezarl79/car-game/14e39f25ab0d93a43c4d13a942152ccc8440e046/index.html"

html = urllib.request.urlopen(BASE).read().decode("utf-8")
start = html.index("<script>")
shell = html[:start]
m = re.search(r"<script>(.*?)</script>", html[start:], re.S)
engine = m.group(1)

with open("engine.js", "w", encoding="utf-8") as f:
    f.write(engine)

import base64, os, urllib.request

# دادهٔ مدل پیکان و درخت‌ها (از درایو یا فایل کنار پروژه)
DATA_ID = os.environ.get("DATA_ID", "1VxCmeuf2D2-0h6G9xkyC_GZ7S9k8fAiZ")
if os.path.exists("game_data.js"):
    peykan = open("game_data.js", encoding="utf-8").read()
else:
    url = "https://drive.usercontent.google.com/download?id=" + DATA_ID + "&export=download&confirm=t"
    peykan = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})).read().decode("utf-8")

GAME_ID = os.environ.get("GAME_ID", "1vWhZFPVNr5QFpawARnZ2NqBnVEOh3qIB")
if os.path.exists("game_src.js"):
    game = open("game_src.js", encoding="utf-8").read()
else:
    gurl = "https://drive.usercontent.google.com/download?id=" + GAME_ID + "&export=download&confirm=t"
    game = urllib.request.urlopen(urllib.request.Request(gurl, headers={"User-Agent": "Mozilla/5.0"})).read().decode("utf-8")

# شیم سازگاری: این باندل three.js فقط چند کلاس صادر می‌کند
PATCHES = [
    ("normalScale: new T.Vector2(0.55, 0.55),", ""),
    ("t.colorSpace = T.SRGBColorSpace;", ""),
    ("ct.colorSpace = T.SRGBColorSpace;", ""),
    ("side: T.BackSide", "side: 1"),
    ("var nitroLight = new T.PointLight(0xff7a1a, 0, 9);", "var nitroLight = { intensity: 0 }; if (nitroLight.intensity) {}"),
    ("nitroLight.position.set(0, 0.6, -2.6);\n  car.add(nitroLight);", ""),
    ("var clock = new T.Clock();",
     "var clock = { t0: performance.now(), getDelta: function () { var n = performance.now(); var d = (n - this.t0) / 1000; this.t0 = n; return d; } };"),
]
for old, new in PATCHES:
    game = game.replace(old, new)

# رنگ و بافت آسفالت: تیره‌تر و ریزتر
LOOK = [
    ("x.fillStyle = '#2f2f31';", "x.fillStyle = '#1b1b1e';"),
    ("var v = 38 + Math.random() * 55;", "var v = 26 + Math.random() * 44;"),
    ("uv.push(1, z / uvScaleV);", "uv.push(3, z / uvScaleV);"),
    ("buildRibbon(ROAD_HALF, 0.03, roadMat, 8);", "buildRibbon(ROAD_HALF, 0.04, roadMat, 3.2);"),
    ("roughness: 0.62,", "roughness: 0.8,"),
    ("metalness: 0.42,", "metalness: 0.12,"),
    ("clearcoat: 0.65,", "clearcoat: 0.55,"),
    ("clearcoatRoughness: 0.22,", "clearcoatRoughness: 0.3,"),
    ("envMapIntensity: 1.5,", "envMapIntensity: 0.85,"),
    ("emissive: 0x222018, emissiveIntensity: 0.25", "emissive: 0x555544, emissiveIntensity: 0.5"),
    ("color: 0x5a4a63, roughness: 1, metalness: 0", "color: 0x3b3550, roughness: 1, metalness: 0"),
]
for old, new in LOOK:
    game = game.replace(old, new)

shell = shell.replace("کوهستان", "جنگل").replace(
    "<p>بازی رانندگی سه‌بعدی با Three.js، بدون فایل باینری خارجی.</p>",
    "<p>بازی رانندگی سه‌بعدی با Three.js، بدون فایل باینری خارجی.</p><p>مدل خودرو: m.zare1367 (CC-BY 4.0) — درخت: island_tree_02 از Poly Haven (CC0)</p>",
)

out = shell + "<script>\n" + engine + "\n</script>\n<script>\n" + peykan + "\n</script>\n<script>\n" + game + "\n</script>\n</body></html>"

with open("index.html", "w", encoding="utf-8") as f:
    f.write(out)

print("index.html", len(out), "bytes; engine", len(engine))
