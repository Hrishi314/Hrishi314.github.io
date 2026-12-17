# Practice data

This branch stores the session history of the practice tools on
https://hrishi314.github.io/quant/. The pages commit here automatically
once a GitHub token is connected on the page.

- `sessions/speed-arithmetic.json`: speed arithmetic sessions
- `sessions/80-in-8.json`: 80 in 8 attempts

Each file lists one session per line. `deleted` holds the ids of sessions
deleted on the site, so they are not restored by a later sync.

GitHub Pages builds from `main`, so commits here do not change the site.
