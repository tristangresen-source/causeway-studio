# Causeway Studio

Website for Causeway Studio, a Dunedin, FL web design studio.

- `index.html`: the main site
- `demos/`: example sites for made-up businesses (hidden from search engines)

Static site, no build step. Hosted on Render.

## Making a sample for a business that asked for one

1. Make a small JSON file with their real, public details (name, cat, town, phone, Google rating and review count, Google Maps link). Add services, prices or hours only if they gave them to you.
2. Run `python3 tools/make_sample.py their-business.json` (add `--style salon|lawn|auto|food` to override the look).
3. Commit and push. The sample appears at `https://causeway-studio.onrender.com/samples/<their-name>/`.
4. Send them the link. If they don't sign up within about two weeks, delete their folder and push again.

Samples carry a banner saying they're a sample by Causeway Studio, are hidden from search engines, and never include made-up reviews or prices.
