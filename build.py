import os, re, base64, gzip, urllib.request

BASE = "https://raw.githubusercontent.com/alirezarl79/car-game/14e39f25ab0d93a43c4d13a942152ccc8440e046/index.html"


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    return urllib.request.urlopen(req).read().decode("utf-8")


def drive_text(file_id):
    return fetch("https://drive.usercontent.google.com/download?id=" + file_id + "&export=download&confirm=t")


def unpack(name, file_id):
    if os.path.exists(name):
        return open(name, encoding="utf-8").read()
    b64 = name + ".b64"
    if os.path.exists(b64):
        raw = open(b64, encoding="utf-8").read().strip()
        return gzip.decompress(base64.b64decode(raw)).decode("utf-8")
    return drive_text(file_id)


# ---------- شل (HTML/CSS) ----------
SHELL_ID = os.environ.get("SHELL_ID", "1d1XPtetUG0LaNEYudM4WlKiihpWWUvnH")
if os.path.exists("shell.html") or os.path.exists("shell.html.b64"):
    shell = unpack("shell.html", SHELL_ID)
else:
    shell = drive_text(SHELL_ID)

# ---------- موتور three.js (از کامیت پایه) ----------
if os.path.exists("engine.js"):
    engine = open("engine.js", encoding="utf-8").read()
else:
    html = fetch(BASE)
    start = html.index("<script>")
    m = re.search(r"<script>(.*?)</script>", html[start:], re.S)
    engine = m.group(1)
    with open("engine.js", "w", encoding="utf-8") as f:
        f.write(engine)

# ---------- دادهٔ مدل پیکان و درخت‌ها ----------
DATA_ID = os.environ.get("DATA_ID", "1VxCmeuf2D2-0h6G9xkyC_GZ7S9k8fAiZ")
data = unpack("game_data.js", DATA_ID)

# ---------- کد بازی ----------
GAME_ID = os.environ.get("GAME_ID", "1FKrS5NmtzezK-K_Y0Bv4-uhy29jl79RW")
if os.path.exists("game_v3.js") or os.path.exists("game_v3.js.b64"):
    game = unpack("game_v3.js", GAME_ID)
else:
    game = drive_text(GAME_ID)

out = (shell + "<script>\n" + engine + "\n</script>\n<script>\n" + data +
       "\n</script>\n<script>\n" + game + "\n</script>\n</body></html>")

with open("index.html", "w", encoding="utf-8") as f:
    f.write(out)

print("index.html", len(out), "bytes; engine", len(engine), "game", len(game), "data", len(data))
