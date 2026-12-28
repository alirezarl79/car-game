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

game = open("game.js", encoding="utf-8").read()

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

out = shell + "<script>\n" + engine + "\n</script>\n<script>\n" + game + "\n</script>\n</body></html>"

with open("index.html", "w", encoding="utf-8") as f:
    f.write(out)

print("index.html", len(out), "bytes; engine", len(engine))
