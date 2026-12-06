#!/usr/bin/env python3
"""Build a private sample homepage for a real business that asked for one.

Usage:
  python3 tools/make_sample.py lead.json            # one business described in a JSON file
  python3 tools/make_sample.py lead.json --style salon

lead.json needs at least "name". Everything else is optional:
  {
    "name": "Fashion Nails",
    "cat": "Nail salon",               # used to pick a style and default services
    "town": "Clearwater",
    "phone": "(727) 555-0100",
    "rating": "4.8", "count": 212,      # real Google rating and review count only
    "maps": "https://www.google.com/maps?...",   # their Google listing
    "headline": "...", "intro": "...",  # optional custom copy
    "services": [["Gel manicure", "$35"], ["Pedicure", ""]],
    "hours": [["Mon - Sat", "9am - 7pm"], ["Sunday", "Closed"]],
    "address": "123 Main St, Clearwater, FL",
    "about": "..."
  }

Writes samples/<slug>/index.html plus its photos. Samples carry a banner saying
they are a sample by Causeway Studio, are hidden from search engines, and should
be deleted after about two weeks if the business doesn't sign up.
Only real, public facts go in: no made-up reviews, prices or claims.
"""
import html, json, re, shutil, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

STYLES = {
    "salon": dict(
        match=r"nail|hair|salon|barber|spa|lash|brow|beauty|stylist|wax|makeup|esthetic|massage|tattoo",
        fonts=("fraunces", "400", "figtree"), display='"Fraunces",Georgia,serif', body='"Figtree",system-ui,sans-serif',
        bg="#FBF7F5", ink="#221A20", dark="#2E1A2B", accent="#5F6B4C", soft="#F6E4DE", on_dark="#F3E8EC",
        radius="999px 999px 18px 18px", btn_radius="999px",
        photos=["salon/img/hero.jpg", "salon/img/chairs.jpg", "salon/img/hair.jpg", "salon/img/tools.jpg"],
        cta="Book an appointment",
        services=["Haircuts and styling", "Color and highlights", "Blowouts", "Treatments", "Special occasion styling", "Consultations"]),
    "lawn": dict(
        match=r"lawn|landscap|tree|garden|pressure|clean|pool|handyman|paint|fence|pest|roof|gutter|irrigat|junk|mov|maid|window|sod|mulch|home",
        fonts=("bricolage-grotesque", "800", "public-sans"), display='"Bricolage Grotesque",system-ui,sans-serif', body='"Public Sans",system-ui,sans-serif',
        bg="#F2F6EE", ink="#13201A", dark="#1D3A28", accent="#8DBF4C", soft="#DCEEF0", on_dark="#E2ECE5",
        radius="18px", btn_radius="10px",
        photos=["lawn/img/hero.jpg", "lawn/img/house.jpg", "lawn/img/hedge.jpg", "lawn/img/path.jpg"],
        cta="Get a free quote",
        services=["Regular service visits", "One-time jobs", "Free estimates", "Residential", "Commercial", "Same-week scheduling"]),
    "auto": dict(
        match=r"auto|\bcars?\b|mechanic|tire|detail|boat|marine|collision|body shop|transmission|brake|oil|motor|plumb|electric|hvac|air condition|repair",
        fonts=("barlow-condensed", "800", "barlow"), display='"Barlow Condensed",Impact,sans-serif', body='"Barlow",system-ui,sans-serif',
        bg="#EDEEEB", ink="#16181A", dark="#1A1D20", accent="#F2C230", soft="#FFFFFF", on_dark="#C9D0D5",
        radius="6px", btn_radius="4px",
        photos=["auto/img/hero.jpg", "auto/img/tech.jpg", "auto/img/tire.jpg", "auto/img/hands.jpg"],
        cta="Call for a quote",
        services=["Diagnostics", "Repairs", "Maintenance", "Free estimates", "All makes and models", "Same-day service on many jobs"]),
    "food": dict(
        match=r"food|truck|taco|restaurant|cafe|coffee|bakery|cater|kava|\bbar\b|grill|pizza|bbq|kitchen|deli|dessert|ice cream",
        fonts=("shrikhand", "400", "work-sans"), display='"Shrikhand",Georgia,serif', body='"Work Sans",system-ui,sans-serif',
        bg="#FFF1CC", ink="#1B1A17", dark="#0F4C4F", accent="#C7E04B", soft="#FBE3A6", on_dark="#CFE3E1",
        radius="24px", btn_radius="999px",
        photos=["tacos/img/hero.jpg", "tacos/img/hand.jpg", "tacos/img/lime.jpg", "tacos/img/spread.jpg"],
        cta="See the menu",
        services=["Dine in", "Take out", "Catering", "Private events", "Daily specials", "Order ahead"]),
}

def pick_style(cat, forced=None):
    if forced: return forced
    for key in ("food", "salon", "lawn", "auto"):
        if re.search(STYLES[key]["match"], (cat or "").lower()): return key
    return "lawn"

SPECIFIC = [
    (r"nail", ["Manicures", "Pedicures", "Gel and dip powder", "Acrylic sets", "Nail art", "Waxing"]),
    (r"barber", ["Haircuts", "Fades and tapers", "Beard trims", "Hot towel shaves", "Kids' cuts", "Line-ups"]),
    (r"lash|brow", ["Lash extensions", "Lash lifts", "Brow shaping", "Brow tinting", "Fills", "Removals"]),
    (r"tattoo", ["Custom tattoos", "Cover-ups", "Fine line work", "Color and black and gray", "Touch-ups", "Free consultations"]),
    (r"massage|spa", ["Massage", "Facials", "Body treatments", "Couples sessions", "Gift cards", "Packages"]),
    (r"lawn|landscap", ["Mowing and edging", "Hedge and shrub trimming", "Mulch and beds", "Yard cleanups", "Sod installation", "Free estimates"]),
    (r"pressure|wash", ["House washing", "Driveways and sidewalks", "Roof cleaning", "Pool decks and patios", "Fences", "Free estimates"]),
    (r"clean|maid", ["Regular home cleaning", "Deep cleaning", "Move-in and move-out", "Office cleaning", "Vacation rentals", "Free estimates"]),
    (r"tree", ["Tree trimming", "Tree removal", "Palm trimming", "Stump grinding", "Storm cleanup", "Free estimates"]),
    (r"detail", ["Interior detailing", "Exterior wash and wax", "Ceramic coating", "Paint correction", "Mobile service", "Packages"]),
    (r"pool", ["Weekly pool service", "Repairs", "Equipment installs", "Green pool cleanup", "Leak detection", "Free estimates"]),
    (r"handyman|home repair|appliance", ["Repairs around the house", "Drywall and painting", "Fixture installs", "Doors and windows", "Small projects", "Free estimates"]),
]

def default_services(cat, style):
    for pat, items in SPECIFIC:
        if re.search(pat, (cat or "").lower()): return items
    return style["services"]

def slugify(s):
    return re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", s.lower())).strip("-")[:48]

def e(s): return html.escape(str(s), quote=True)

def build(lead, style_key=None):
    name = lead["name"].strip()
    s = STYLES[pick_style(lead.get("cat", ""), style_key)]
    town = lead.get("town", "").strip() or "Tampa Bay"
    phone = lead.get("phone", "")
    tel = "+1" + re.sub(r"\D", "", phone)[-10:] if phone else ""
    rating, count = lead.get("rating"), int(lead.get("count") or 0)
    headline = lead.get("headline") or f"{name}, proudly serving {town}."
    intro = lead.get("intro") or (f"{lead.get('cat','Local business')} in {town}. "
             + (f"Rated {rating} stars by {count} customers on Google. " if count >= 3 and rating else "")
             + ("Call or send a request and we'll get right back to you." if phone else ""))
    services = lead.get("services") or [[x, ""] for x in default_services(lead.get("cat", ""), s)]
    hours = lead.get("hours") or []
    about = lead.get("about") or f"{name} is a locally run business in {town}. This section will tell your story: how you started, what you care about, and why customers keep coming back."
    slug = slugify(name)
    out = ROOT / "samples" / slug
    (out / "img").mkdir(parents=True, exist_ok=True)
    imgs = []
    for i, p in enumerate(s["photos"]):
        dst = out / "img" / f"p{i}.jpg"; shutil.copy(ROOT / "demos" / p, dst); imgs.append(f"img/p{i}.jpg")

    f_disp, w_disp, f_body = s["fonts"]
    svc_html = "".join(f'<li><span>{e(n)}</span>{f"<b>{e(p)}</b>" if p else ""}</li>' for n, p in services)
    hours_html = "".join(f"<tr><td>{e(d)}</td><td>{e(h)}</td></tr>" for d, h in hours)
    rating_html = (f'<a class="rating" href="{e(lead["maps"])}" target="_blank" rel="noopener"><strong>{e(rating)}</strong>'
                   f'<span>{"★"*round(float(rating))}</span><em>{count} Google reviews</em></a>') if count >= 3 and rating and lead.get("maps") else ""
    call_btn = f'<a class="btn ghost" href="tel:{tel}">Call {e(phone)}</a>' if phone else ""

    page = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>{e(name)} · sample website by Causeway Studio</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fontsource/{f_disp}@5/{w_disp}.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fontsource/{f_body}@5/400.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fontsource/{f_body}@5/600.css">
<style>
:root{{--bg:{s['bg']};--ink:{s['ink']};--dark:{s['dark']};--accent:{s['accent']};--soft:{s['soft']};--ondark:{s['on_dark']};--r:{s['radius']};--br:{s['btn_radius']};--d:{s['display']};--b:{s['body']}}}
*{{box-sizing:border-box;margin:0;padding:0}}html{{scroll-behavior:smooth}}
body{{font-family:var(--b);font-size:17px;line-height:1.6;color:var(--ink);background:var(--bg)}}
img{{display:block;max-width:100%}}a{{color:inherit}}:focus-visible{{outline:3px solid var(--accent);outline-offset:3px}}
.wrap{{max-width:1180px;margin:0 auto;padding:0 26px}}
.sample-bar{{background:#111;color:#fff;font-size:13px;text-align:center;padding:8px 14px}}
.sample-bar a{{color:#FFB547}}
header{{background:var(--dark);color:#fff}}
.nav{{display:flex;justify-content:space-between;align-items:center;height:72px;gap:16px}}
.brand{{font-family:var(--d);font-weight:{w_disp};font-size:24px;line-height:1.05;text-decoration:none}}
.btn{{display:inline-flex;align-items:center;justify-content:center;padding:14px 24px;border-radius:var(--br);font-weight:600;text-decoration:none;border:2px solid transparent}}
.btn.main{{background:var(--accent);color:var(--ink)}}
.btn.ghost{{border-color:rgba(255,255,255,.55);color:#fff}}
.hero{{position:relative;color:#fff;background:var(--dark);overflow:hidden}}
.hero>img{{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.42}}
.hero .wrap{{position:relative;padding-top:110px;padding-bottom:110px}}
h1{{font-family:var(--d);font-weight:{w_disp};font-size:clamp(40px,6.4vw,84px);line-height:1;letter-spacing:-.02em;max-width:12em}}
.hero p{{font-size:19px;color:var(--ondark);max-width:32em;margin:24px 0 32px}}
.actions{{display:flex;gap:12px;flex-wrap:wrap}}
.rating{{display:inline-flex;align-items:center;gap:10px;margin-top:34px;background:rgba(255,255,255,.12);padding:10px 16px;border-radius:var(--br);text-decoration:none;font-size:15px}}
.rating strong{{font-size:22px}}.rating span{{color:#FFC94A;letter-spacing:2px}}.rating em{{font-style:normal;color:var(--ondark)}}
section{{padding:96px 0}}
h2{{font-family:var(--d);font-weight:{w_disp};font-size:clamp(34px,4.4vw,56px);line-height:1.05;color:var(--dark);margin-bottom:30px}}
.split{{display:grid;grid-template-columns:1fr 1fr;gap:64px;align-items:center}}
.photo{{border-radius:var(--r);overflow:hidden;aspect-ratio:4/5}}.photo img{{width:100%;height:100%;object-fit:cover}}
ul.svc{{list-style:none;display:grid;grid-template-columns:1fr 1fr;gap:0 40px}}
ul.svc li{{display:flex;justify-content:space-between;gap:12px;padding:15px 0;border-bottom:1px solid rgba(0,0,0,.12);font-weight:600}}
ul.svc b{{color:var(--dark)}}
.about{{background:var(--soft)}}
.about p{{font-size:18.5px;max-width:36em}}
.gal{{display:grid;grid-template-columns:1.4fr 1fr 1fr;gap:14px}}
.gal img{{width:100%;height:320px;object-fit:cover;border-radius:var(--r)}}
.visit{{background:var(--dark);color:var(--ondark)}}.visit h2{{color:#fff}}
.visit table{{border-collapse:collapse;width:100%;max-width:420px;margin-top:10px}}
.visit td{{padding:10px 0;border-bottom:1px solid rgba(255,255,255,.15)}}.visit td+td{{text-align:right;color:#fff}}
.big-phone{{font-family:var(--d);font-weight:{w_disp};font-size:34px;color:#fff;text-decoration:none}}
form{{background:var(--bg);color:var(--ink);border-radius:20px;padding:32px}}
form h3{{font-family:var(--d);font-weight:{w_disp};font-size:26px;color:var(--dark);margin-bottom:16px}}
label{{display:grid;gap:6px;font-size:14px;font-weight:600;margin-bottom:14px}}
input,textarea{{font:16px var(--b);padding:12px 14px;border:2px solid rgba(0,0,0,.15);border-radius:10px}}
form .btn{{width:100%}}.note{{margin-top:12px;font-size:14px}}
footer{{background:#111;color:#aaa;font-size:14px;padding:26px 0}}footer .wrap{{display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px}}footer a{{color:#fff}}
@media(max-width:900px){{.split,ul.svc{{grid-template-columns:1fr}}.gal{{grid-template-columns:1fr 1fr}}.gal img{{height:200px}}.gal img:first-child{{grid-column:span 2}}}}
@media(max-width:560px){{body{{font-size:16px}}section{{padding:70px 0}}.hero .wrap{{padding-top:70px;padding-bottom:70px}}.nav .btn{{display:none}}}}
</style></head><body>
<div class="sample-bar">Sample design for {e(name)} by <a href="https://causeway-studio.onrender.com/">Causeway Studio</a>. Not the official website yet. Photos are placeholders.</div>
<header><div class="wrap nav"><a class="brand" href="#top">{e(name)}</a>{f'<a class="btn main" href="tel:{tel}">{e(phone)}</a>' if phone else ''}</div></header>
<main id="top">
<section class="hero" style="padding:0"><img src="{imgs[0]}" alt=""><div class="wrap">
<h1>{e(headline)}</h1><p>{e(intro)}</p>
<div class="actions"><a class="btn main" href="#contact">{e(s['cta'])}</a>{call_btn}</div>{rating_html}
</div></section>
<section><div class="wrap split"><div class="photo"><img src="{imgs[1]}" alt=""></div><div><h2>What we do</h2><ul class="svc">{svc_html}</ul></div></div></section>
<section class="about"><div class="wrap"><h2>About {e(name)}</h2><p>{e(about)}</p></div></section>
<section><div class="wrap"><h2>Our work</h2><div class="gal"><img src="{imgs[2]}" alt=""><img src="{imgs[3]}" alt=""><img src="{imgs[1]}" alt=""></div></div></section>
<section class="visit" id="contact"><div class="wrap split" style="align-items:start"><div><h2>Get in touch</h2>
{f'<a class="big-phone" href="tel:{tel}">{e(phone)}</a>' if phone else ''}
<p style="margin-top:10px">{e(lead.get('address') or town + ', FL')}</p>
{f'<table>{hours_html}</table>' if hours_html else ''}
{f'<p style="margin-top:18px"><a href="{e(lead["maps"])}" target="_blank" rel="noopener">Find us on Google Maps</a></p>' if lead.get('maps') else ''}
</div><form onsubmit="event.preventDefault();this.querySelector('.note').hidden=false"><h3>Send a request</h3>
<label>Name<input required></label><label>Phone<input type="tel" required></label><label>How can we help?<textarea rows="3"></textarea></label>
<button class="btn main" type="submit">Send request</button><p class="note" hidden>This is a sample, so the form doesn't send yet. On the live site, requests go straight to your phone.</p></form></div></section>
</main>
<footer><div class="wrap"><span>© {e(name)}</span><span>Sample by <a href="https://causeway-studio.onrender.com/">Causeway Studio</a></span></div></footer>
</body></html>"""
    (out / "index.html").write_text(page, encoding="utf-8")
    return out

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(__doc__); sys.exit(1)
    lead = json.loads(Path(sys.argv[1]).read_text())
    style = sys.argv[sys.argv.index("--style") + 1] if "--style" in sys.argv else None
    out = build(lead, style)
    print(f"Built {out.relative_to(ROOT)}/index.html  ->  https://causeway-studio.onrender.com/{out.relative_to(ROOT).as_posix()}/")
