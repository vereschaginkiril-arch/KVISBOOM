# KvizBoom — Render deployment

## Render
1. Push the contents of this folder to a GitHub repository.
2. In Render, create a **New Web Service** and connect the repository (or use the included `render.yaml`).
3. Build command: `pip install -r requirements.txt`
4. Start command: `python server.py`
5. Add `GEMINI_API_KEY` in Render → Environment to enable Gemini quiz generation and answer explanations.
6. Render health check: `/health`.

The service listens on `0.0.0.0` and uses Render's `PORT` environment variable. Uploaded media is stored under `public/uploads`; on ephemeral Render disks, uploads may be lost after redeploy/restart. Use a persistent disk or object storage if uploads must survive.

## PRO access note
`?pro=1` enables the PRO interface and persists the PRO flag in browser storage. The included first-entry password screen and the admin panel use `39505`, as requested. This is a **client-side convenience gate**, not secure payment authorization: the password and PRO flag can be inspected or bypassed in browser code. For production paid access, replace it with server-verified, signed/expiring access tokens issued by your Telegram bot. Do not use the shared password as proof of payment.

## Telegram bot
The bot should send the public free link for the free version and a `?pro=1` URL after verified payment. A link parameter alone does not securely prove that a user purchased PRO; see the note above.

The file `docs/admin-entry-guide.png` is an **illustrative annotated guide** showing the approximate location of the admin lock button (it is not a live screenshot from your deployed instance). You can send it to PRO users from your Telegram bot.
