# Personal site of Wilfrid Compaoré

Source of <https://compaoresougrinomawilfrid.github.io>. GitHub Pages builds it with Jekyll at every commit; nothing has to be installed.

| To change | Edit |
|---|---|
| Name, email, profile links | `_config.yml`, first block |
| Photo | `assets/img/portrait.jpg`, found by its name |
| CV as a PDF | `assets/cv.pdf`, found by its name |
| Publications | `_publications/YYYY-MM-DD-title.md`, one file each |
| CV | `_data/cv.yml` |
| Menu | `_data/navigation.yml` |
| Research page, other pages | `_pages/` |
| Projects | `_projects/`, one file each. `order` sets the place in the list. For a live demonstration, copy `fl-factory.md`: `live` and `code` are the two links, `picture` is a file in `assets/img/` |
| Research news | `_news/YYYY-MM-DD-title.md` |
| Digest | `_digest/YYYY-MM-DD-title.md` |
| Blog | `_posts/YYYY-MM-DD-title.md` |
| Images in the texts | `assets/img/` |
| Colors and layout | `assets/css/site.css`, first block |
| Waves, edges and moving figures | `assets/js/signal.js` |

The page `/write/` does the file work: it names and fills new texts and publications, prepares images, links to every existing file, and says when a change is online.

A text with `draft: true` in its header is built but listed nowhere. This repository is public, so a draft can still be read here.

Text © Sougrinoma Wilfrid Compaoré. Typefaces: B612 and STIX Two Text (SIL Open Font License). Equations: KaTeX (MIT).
