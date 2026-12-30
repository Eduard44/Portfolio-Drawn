"""Builds the site pages from content.json. Run: python build.py"""
import json
from html import escape as e
from pathlib import Path

ROOT = Path(__file__).parent
C = json.loads((ROOT / "content.json").read_text(encoding="utf-8"))
PAGES = C["pages"]
MAIL = f'mailto:{C["email"]}'

RULE = '<span class="rule" data-drawn="rule"></span>'
SIDE = '<span class="side" data-drawn="vrule"></span>'
PLAY = '<span class="play" aria-hidden="true" data-drawn="box" data-fill="paper"><svg viewBox="0 0 24 24"><path d="M7 4.5v15l12.5-7.5z"/></svg></span>'


def art(name):
    return f'<span class="art" data-drawn="art" data-art="{name}" aria-hidden="true"></span>'


def frame(shape, inside, more=""):
    return f'<div class="frame {shape}" data-drawn="box"{more}><div class="media">{inside}</div></div>'


# The real shape of a video, for the big player: some covers are cropped square.
SHAPES = {x["video"]: p["shape"] for p in PAGES if p["shape"] != "square" for x in p["projects"] if x["video"]}


def video(vid, title, img, shape, loop=False):
    return frame(
        shape,
        f'<button class="video" type="button" data-video="{e(vid)}" data-shape="{SHAPES.get(vid, shape)}"{" data-loop" if loop else ""} '
        f'aria-label="Play {e(title)}"><img src="{img}" alt="">{PLAY}</button>',
    )


def layout(root, title, desc, current, main):
    nav = "".join(
        f'<a href="{root}{p["slug"]}/"{" aria-current=page data-drawn=loop data-color=red" if p["slug"] == current else ""}>{e(p["title"])}</a>'
        for p in PAGES
    )
    links = "".join(
        f'<a href="{e(C[k])}" rel="noopener" target="_blank">{n}</a>'
        for k, n in (("upwork", "Upwork"), ("fiverr", "Fiverr"))
        if C[k]
    )
    return f"""<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="{root}assets/img/icon.svg" type="image/svg+xml">
<link rel="preload" href="{root}assets/fonts/atkinson-Bold.woff" as="font" type="font/woff" crossorigin>
<link rel="stylesheet" href="{root}assets/style.css">
<script>document.documentElement.classList.add("js");try{{document.documentElement.dataset.theme=localStorage.getItem("paper")||"light"}}catch(e){{}}</script>
<script src="{root}assets/draw.js" defer></script>
<script src="{root}assets/site.js" defer></script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top">
<a class="logo" href="{root or './'}">Eduard Creatives</a>
<button class="menu" type="button" aria-expanded="false" aria-controls="nav">Menu</button>
<nav id="nav" aria-label="Work">{nav}</nav>
<button class="theme" type="button">Dark</button>
{RULE}
</header>
<main id="main">
{main}
</main>
<footer class="contact" id="contact">
<div><h2>Have a project in mind?</h2>
<a class="button" data-drawn="box" data-fill="solid" href="{MAIL}">Email me</a>
<p class="address"><a href="{MAIL}">{e(C["email"])}</a>{links}</p></div>
{art("pencil")}
</footer>
<dialog class="player" aria-label="Video">
<button class="close" type="button">Close</button>
<div class="frame" data-drawn="box"><div class="media"></div></div>
</dialog>
<dialog class="mail" aria-labelledby="mail-title">
<button class="close" type="button">Close</button>
<h2 id="mail-title">Email me</h2>
<p class="mail-address">{e(C["email"])}</p>
<button class="button copy" type="button" data-drawn="box" data-fill="solid" data-email="{e(C["email"])}"><span aria-live="polite">Copy email address</span></button>
<p>Or write to me now in:</p>
<ul>
<li><a href="https://mail.google.com/mail/?view=cm&amp;fs=1&amp;to={e(C["email"])}" target="_blank" rel="noopener">Gmail</a></li>
<li><a href="https://outlook.live.com/mail/0/deeplink/compose?to={e(C["email"])}" target="_blank" rel="noopener">Outlook</a></li>
<li><a href="{MAIL}" data-app>My email app</a></li>
</ul>
</dialog>
</body>
</html>
"""


def worklist(root, skip=None):
    rows = "".join(
        f'<li><a href="{root}{p["slug"]}/"><b>{e(p["title"])}</b>{art(p["slug"])}</a>{RULE}</li>' for p in PAGES if p["slug"] != skip
    )
    return f'<ul class="worklist">{rows}</ul>'


def project(p, page_shape):
    shape = p.get("shape", page_shape)
    if p["video"]:
        media = video(p["video"], p["title"], f'../assets/img/{p.get("image") or p["video"] + ".jpg"}', shape, p.get("loop"))
    elif p.get("link"):
        media = frame(
            shape,
            f'<a class="still" href="{e(p["link"])}" aria-hidden="true" tabindex="-1">'
            f'<img src="../assets/img/{e(p["image"])}" alt=""></a>',
        )
    else:
        media = frame(shape + " empty", "<span>Video coming soon</span>", ' data-cross data-color="locked"')
    small = " small" if p.get("small") else " full" if shape != page_shape else ""
    anchor = f' id="{e(p["id"])}"' if p.get("id") else ""
    out = [f'<article class="project{small}"{anchor}>{media}<h2>{e(p["title"])}</h2>']
    if p["client"]:
        out.append(f'<p class="client">{e(p["client"])}</p>')
    if p["did"]:
        out.append(f'<p>{e(p["did"])}</p>')
    if p["software"]:
        out.append(f'<p class="client">{e(p["software"])}</p>')
    if p.get("link"):
        out.append(f'<p><a class="textlink" href="{e(p["link"])}">Watch the full edit</a></p>')
    return "".join(out) + "</article>"


def featured():
    out = []
    for f in C["featured"]:
        page = next(p for p in PAGES if p["slug"] == f["page"])
        item = next(x for x in page["projects"] if x["video"] == f["video"])
        img = f'assets/img/{f.get("image") or item.get("image") or item["video"] + ".jpg"}'
        out.append(
            f'<article class="project">{video(item["video"], item["title"], img, "square", item.get("loop"))}'
            f'<h3>{e(item["title"])}</h3><p class="client"><a href="{page["slug"]}/">{e(page["title"])}</a></p></article>'
        )
    return f'<div class="grid squares">{"".join(out)}</div>'


def home():
    reviews = "".join(
        f'<figure>{SIDE if i else ""}<blockquote>{e(r["text"])}</blockquote><figcaption>{e(r["name"])}'
        + (f'<span>{e(r["company"])}</span>' if r["company"] else "")
        + "</figcaption></figure>"
        for i, r in enumerate(C["reviews"])
    )
    resume = (
        '<a class="textlink" href="assets/resume.pdf" download="Eduard-Milushev-CV.pdf">Download resume</a>'
        if (ROOT / "assets/resume.pdf").exists()
        else ""
    )
    return f"""<div class="opening">
<section class="hero">
<h1 data-drawn="name"><span>Eduard</span></h1>
<div class="lead"><p>I edit videos, animate and design sound for creators and brands.</p>
<a class="button" data-drawn="box" data-fill="solid" href="{MAIL}">Email me</a></div>
</section>
<section class="intro" aria-label="Introduction video">
{video(C["intro"], "my 15-second introduction", "assets/img/intro.jpg", "wide")}
</section>
</div>
<section class="block"><h2>Selected work</h2>{RULE}{featured()}</section>
<section class="block"><h2>All work</h2>{RULE}{worklist("")}</section>
<section class="block"><h2>Reviews</h2>{RULE}<div class="reviews">{reviews}</div></section>
<section class="block"><h2>About</h2>{RULE}<div class="about">
<div class="portrait" data-drawn="ring"><img src="assets/img/eduard.jpg" width="590" height="590" alt="Eduard with a camera strap around his neck" loading="lazy"></div>
<div><p class="large">I'm Eduard Milushev, a video editor with 8+ years of experience helping creators and businesses make videos people want to watch.</p>
<p>I focus on clean edits, strong pacing and visuals that hold attention.</p>
<p>I work in After Effects, DaVinci Resolve, Premiere Pro and CapCut.</p>{resume}</div>
</div></section>"""


def write(path, html):
    path.parent.mkdir(exist_ok=True)
    path.write_text(html, encoding="utf-8", newline="\n")


write(
    ROOT / "index.html",
    layout("", "Eduard, video editor and motion designer",
           "Video editing, motion graphics, animation and sound design by Eduard Milushev.", None, home()),
)
for p in PAGES:
    body = (
        f'<section class="pagehead"><div><h1>{e(p["title"])}</h1><p>{e(p["text"])}</p></div>{art(p["slug"])}</section>'
        f'<section class="grid {p["shape"]}s">{"".join(project(x, p["shape"]) for x in p["projects"])}</section>'
        f'<section class="block"><h2>More work</h2>{RULE}{worklist("../", p["slug"])}</section>'
    )
    write(ROOT / p["slug"] / "index.html",
          layout("../", f'{p["title"]} | Eduard Creatives', p["text"], p["slug"], body))
print("Built", len(PAGES) + 1, "pages")
