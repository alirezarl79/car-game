import os, base64, gzip, urllib.request


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    return urllib.request.urlopen(req).read().decode("utf-8")


def drive_text(file_id):
    return fetch("https://drive.usercontent.google.com/download?id=" + file_id + "&export=download&confirm=t")


def maybe_gunzip(text):
    if text.startswith("GZB64:"):
        return gzip.decompress(base64.b64decode(text[6:].strip())).decode("utf-8")
    return text


SHELL_ID = os.environ.get("SHELL_ID", "1MnguJb8ZfK1wfZPXgpD_Y-RFjJ18dZLG")
shell = maybe_gunzip(drive_text(SHELL_ID))

ENGINE_ID = os.environ.get("ENGINE_ID", "1halpS4HhKW_ZK4LiHaL3t3xLOi7uAQg9")
if os.path.exists("engine.js") and os.path.getsize("engine.js") > 50000:
    engine = open("engine.js", encoding="utf-8").read()
else:
    engine = drive_text(ENGINE_ID)

DATA_ID = os.environ.get("DATA_ID", "1tSYcLMb1xaNtYYthubR7okbs2Hs7ctIU")
data = maybe_gunzip(drive_text(DATA_ID))

EXTRA_ID = os.environ.get("EXTRA_ID", "1sQnz1Fg7SyiOr4opau2m70lmfTQr46Qh")
extra = ""
if EXTRA_ID:
    try:
        extra = maybe_gunzip(drive_text(EXTRA_ID)) + "\n"
    except Exception as e:
        print("extra skipped:", e)

try:
    GAME_ID = open("game_id.txt").read().strip()
except Exception:
    GAME_ID = "1T9gLQzGWqD3znJLpSuSWZUAKRWrS59ag"
game = maybe_gunzip(drive_text(GAME_ID))

out = (shell + "<script>\n" + engine + "\n</script>\n<script>\n" + data +
       "\n</script>\n<script>\n" + extra + "\n</script>\n<script>\n" + game +
       "\n</script>\n</body></html>")

with open("index.html", "w", encoding="utf-8") as f:
    f.write(out)

print("index.html", len(out), "bytes; shell", len(shell), "game", len(game), "data", len(data), "extra", len(extra))
