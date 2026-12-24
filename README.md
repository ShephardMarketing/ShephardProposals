# Shephard Marketing proposal sites

One passcode-protected page per client, hosted on Vercel (project `shephard-proposals`).

## Add a proposal
1. Copy `proposals/indoor-outdoor-guy.json` to `proposals/<client-slug>.json` and edit the content. Section types: cards, stats, table, split, path, timeline, steps, plans, formula, waterfall, builder, work, respond. `builder` lets the client pick services; the choice is sent with their response.
2. In Vercel, add the env var `PASSCODE_<CLIENT_SLUG>` (dashes become underscores). Without it the page returns 404.
3. Push. The page is at `/<client-slug>/`.

Shared things (logo, case studies, testimonial videos, review) live in `data/agency.json`. Videos live in `public/assets/video/`.

## Responses
The three buttons post to `/api/respond`. Set `RESEND_API_KEY` + `RESPONSE_EMAIL_TO` (and optionally `RESPONSE_EMAIL_FROM`), or `RESPONSE_WEBHOOK_URL`, to have them delivered. If neither is set, the page opens an email to kk@shephard.ai for the visitor to send.
