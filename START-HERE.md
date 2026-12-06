# Ascend — 5 Batches / Friend's Independent Vercel Package

## ZIP mein kya hai?
Current live site's 5 batches are included as a **fresh standalone catalog**, not the old 411-record fallback:

| Batch | Learning records | Chapter paths | Video links | PDF links | Practice files |
|---|---:|---:|---:|---:|---:|
| GK |63|4|46|114|43|
| Reasoning |125|11|47|44|113|
| English |193|15|76|145|114|
| Maths |86|10|52|85|43|
| Nirman 2026 |151|40|147|146|0|
| **Total** |**618**|**80**|**368**|**534**|**313**|

There are **1,214 distinct resource IDs / 1,215 placements**. Some original resources are referenced twice. All **313 current native quiz datasets** are bundled. The 17 newly encountered original quiz HTML files are also saved in `quiz-originals/`; source HTML is not executed inside the main application.

**Important:** This is a website/source + arranged-content-index ZIP, **not a complete offline backup of the large lecture videos/PDFs**. Video/PDF streaming and downloads still require the original file provider and internet. A ZIP cannot guarantee future provider uptime. Known original MKV lectures may need an external compatible player.

## Content folders
- `BATCHES/INDEX.json` — batch inventory.
- `BATCHES/ALL-RESOURCES.csv` — all resource references, original source links and known file sizes.
- `BATCHES/<batch-id>/batch.json` — full batch structure.
- `BATCHES/<batch-id>/chapters/<chapter or subject/topic>/lessons.json` and `resources.csv` — chapter-wise arrangement.
- `courses.js`, `media-manifest.json`, `quiz-data/` — actual application catalog, complete current media registration metadata, native quizzes.
- `BATCHES/` is an export snapshot. Future hosted auto-sync updates the independent database/UI, not files inside this downloaded ZIP.

## Dost ko Vercel par kaise host karna hai?
**One-time setup zaroori hai. Sirf ZIP upload karne se database/secrets automatically create nahi hote.** No original owner's credentials are included.

1. Extract the ZIP. Open the extracted `Ascend-Friend-Vercel` folder. It contains `package.json` and `vercel.json` directly. Upload its contents to a **new private Git repository** under your own account; import that repository into **your own new Vercel project**. A ZIP file itself is not a Vercel repository import.
   - Alternative on a computer: `npx vercel` from this folder, then `npx vercel --prod`. Select **your own account and a new project**. Do not link the original Ascend project.
2. Use **Node 22.x**, Framework **Other**, Install `npm ci`, Build `npm run build`, Output `public`. The included `vercel.json` already defines the normal build and daily cron. If Vercel asks to approve paid features, stop; none are necessary for the intended Hobby setup.
3. Note your exact new production URL, for example `https://your-site.vercel.app`. Do not use the original Ascend URL, preview deployment URL or a URL containing paths/query parameters.
4. On your computer, run:
   ```sh
   node tools/generate-env.cjs https://your-site.vercel.app
   ```
   This generates private files **locally**, in `.private-setup/`, without network access. Never upload/share that directory. It is excluded by both Git and Vercel ignore files.
5. Open `.private-setup/VERCEL-ENV-PRIVATE.txt`. Add its four values to **your Vercel project's Settings → Environment Variables → Production**:
   - `ONYX_ORIGIN` — your exact production origin.
   - `ONYX_ENCRYPTION_KEY` — newly generated encryption key.
   - `ONYX_SETUP_HASH` — hash of your own setup token.
   - `CRON_SECRET` — newly generated scheduled-task secret.
6. Create/connect **your own separate Upstash Redis database** to this project. Select a free plan only if available; do not unintentionally accept paid billing. The application supports either variable pair:
   - `KV_REST_API_URL` + `KV_REST_API_TOKEN`, **or**
   - `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`.
   Use a read/write REST token. Never reuse the original owner's database, keys or environment values.
7. **Redeploy Production** after adding the environment/database configuration.
8. Open the private setup URL in `.private-setup/OWNER-SETUP-PRIVATE.txt`. Choose your own strong password; enroll Authenticator and passkey/browser-device key. Keep the one-time recovery key offline. Do not post passwords/QR/OTP/setup links in chat.
9. In your new Studio → **Source sync → Check source now**, confirm successful checks for **both** sources. The first check must not duplicate the snapshot. Check Vercel → project Cron Jobs: one enabled daily task.

Without database/environment setup, the bundled current catalog remains browseable, but secure admin and durable future auto-sync are **not active**. On a friend's not-yet-created deployment, real scheduled execution cannot be verified in advance.

## Daily automatic updates
- Four mapped batches (GK/Reasoning/English/Maths): `https://parmar-topperss.vercel.app/`.
- One Nirman batch: `https://nirman-batch-2026.vercel.app/`.
- Vercel cron: `0 0 * * *` UTC. On Hobby, approximately **05:30–06:29 IST** daily; timing/provider/free quotas can vary. CRON_SECRET is required for the authenticated cron route.
- Visitor-assisted checks are globally limited to approximately hourly. Visible pages check published freshness every five minutes and on tab return. A running lecture/PDF is not reloaded.
- **Add-only**: new source items/resources append; existing local names, artwork, settings and known local deletions are preserved. Source removals do not delete your copy. Existing source edits are not blindly overwritten onto local edits.
- This is not an instant webhook, offline media mirror, or unlimited always-on guarantee. If a source changes its data format or disappears, adapter maintenance may be needed.
- After copying, the friend's site and original Ascend are **independent**. Both follow the approved upstream sources, not each other's admin edits.

## Check before deployment
```sh
npm ci
npm run verify:package
npm run build
npm start
```
Local browser: `http://localhost:3000`. HTTPS and the exact configured production origin are required for production passkeys. Do not rotate the encryption key after owner enrollment; it protects stored data.

## Safety / sharing
No owner password, database token, private encryption key, Authenticator secret, recovery key, browser cookie, existing owner record or project-account connection is included. Developer/support/Telegram branding is intentionally retained from the original public site. Keep the ZIP/repository private and share only with people entitled to use the included content. Third-party libraries retain their upstream license/notices in `vendor/` and dependencies.
