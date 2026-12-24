# CommitteeYaar — Committee/BC Hisaab App Pakistan

Committee, BC aur kameti chalane walay organizer ke liye hisaab ka tool:
members, baari schedule, qist paid/partial/pending, one-tap WhatsApp reminder,
monthly summary. **Paisa app mein jama nahi hota** — ye sirf record/reminder
tool hai, is liye koi fintech license nahi chahiye.

- **Price:** 14 din FREE trial, phir **Rs. 499/month** (unlimited committees)
- **Demo/support WhatsApp:** 0335-9635567
- **Stack:** Next.js (TypeScript) + Neon Postgres, Vercel par deploy
- **Design:** Roman Urdu UI, mobile-first, emerald theme

## Cloud phase — kya kya hai

1. **Accounts** — mobile number + password signup/login. Password scrypt hash
   mein save hota hai (plain kabhi nahi, kisi ko nazar nahi aata). Signed
   httpOnly session cookie (30 din), login lockout (15 minute mein 8 ghalat
   try = lock), logout, password change. Har organizer ka data `user_id` se
   alag — har query ownership-checked hai.
2. **Cloud database (Neon)** — `users`, `committees`, `members`, `payments`,
   `admin_actions`, `login_attempts`. Self-migrating: pehli request par tables
   khud ban jati hain (`lib/db.ts`), manual schema `db/schema.sql` mein hai.
   Phone gum/badle to naye phone par login karke poora hisaab wapas.
3. **Demo committee** — signup par demo committees account mein ban jati hain
   (checkbox se band bhi kar sakte hain), ek tap par delete ho jati hain.
4. **Trial/subscription gate** — signup par 14 din free khud shuru. Khatam
   honay par login + hisaab dekhna chalta rehta hai, lekin nayi entry band ho
   jati hai aur renew screen aati hai: *"Rs. 499 Easypaisa/JazzCash par
   bhejein, screenshot WhatsApp 0335-9635567 par bhejein, 30 din renew ho
   jayega."* App mein baaki dinon ka banner bhi dikhta hai. Blocked user
   login hi nahi kar sakta.
5. **Admin panel** — `admin-panel/` mein bilkul alag app (apna package.json,
   apna Vercel project, wohi database). Main website par is ka **koi link
   nahi**, `noindex` hai. Detail: `admin-panel/README.md`.
6. **Backup** — hisaab JSON file mein download, aur backup file load karke
   restore bhi ho jata hai (cloud ke ilawa extra safety).

`DATABASE_URL` set na ho to landing page normal chalti hai aur `/app` par
friendly "setup ho rahi hai" screen aati hai — crash/500 nahi.

## Deploy steps (exact)

### 1. Neon database banayein (ek dafa)

1. [neon.tech](https://neon.tech) par login karein (GitHub/Google se).
2. **New Project** → naam `committeeyaar`, region sab se qareeb wali
   (maslan AWS Asia Pacific / Singapore).
3. Project khulte hi **Connect** button → **Pooled connection** select karein
   (host mein `-pooler` hoga) → connection string copy karein.
4. Ye string **secret** hai: sirf Vercel env mein dalegi. Chat, code ya
   screenshot mein kabhi na bhejein. Muse ko deni ho to secure card se dein.

Tables khud ban jayengi — Neon mein kuch chalane ki zaroorat nahi.

### 2. Main website (Vercel project: `committeeyaar`)

1. GitHub repo `committeeyaar` ko Vercel mein import karein (Next.js
   auto-detect, root directory repo ki root).
2. **Settings → Environment Variables** mein dalen (Production):
   - `DATABASE_URL` = Neon pooled connection string
   - `SESSION_SECRET` = lamba random secret (`openssl rand -hex 32`)
   - `NEXT_PUBLIC_SITE_URL` = `https://committeeyaar.vercel.app`
3. Deploy karein, domain `committeeyaar.vercel.app` confirm karein.
4. Site khol kar `/app` par test account banayein — demo committee dikhni
   chahiye, logout/login karke hisaab wapas aana chahiye.

### 3. Admin panel (ALAG Vercel project)

1. Wohi GitHub repo dobara **Add New Project** se import karein, lekin
   **Root Directory = `admin-panel`** rakhein. Project ka naam maslan
   `committeeyaar-admin` — ye link kisi ko na dein, public site par kahin
   nahi lagana.
2. **Environment Variables** (Production) sirf teen:
   - `DATABASE_URL` = wohi Neon pooled connection string
   - `ADMIN_SESSION_SECRET` = alag lamba random secret
     (`SESSION_SECRET` se mukhtalif)
   - `ADMIN_PHONE` = `03359635567`
   Password/hash env mein nahi dalna — hash banane ki zaroorat hi nahi.
3. Deploy karke **foran khud admin link kholein**: pehli dafa setup screen
   aayegi, admin number + naya password (kam az kam 8 characters, confirm)
   set karein. Hash database mein save ho jata hai aur setup hamesha ke
   liye band. **Ye step link share karne se pehle lazmi hai** (admin link
   waise bhi kabhi share/public nahi karna). Phir dashboard par organizers
   ki tadaad dikhni chahiye; password baad mein panel ke **Password
   Badlein** tab se badla ja sakta hai.

### 4. Roz ka kaam — renew kaise hoga

1. Organizer Rs. 499 Easypaisa/JazzCash par bhej kar screenshot WhatsApp
   0335-9635567 par bhejti/bhejta hai.
2. Hamad admin panel → **Organizers** → naam/number search → **+30 din
   Renew** dabata hai. Bas — usi waqt app mein nayi entry khul jati hai.
3. Dashboard par "3 din mein khatam honay walay" list se pehle hi WhatsApp
   reminder bhej sakte hain (button tayyar message kholta hai).
4. Kisi ko extra waqt dena ho to **+7 din**, masla ho to **Block**,
   hamesha ke liye hatana ho to **Delete** (do dafa confirm mangta hai).
   Har action audit log mein likha jata hai.

## Security notes

- Passwords scrypt hash mein; session cookies httpOnly + HMAC signed
  (admin: 12 ghantay, organizer: 30 din). Login lockout dono taraf.
- Admin credentials sirf admin project ke env mein — main website ke code/env
  mein admin ka kuch nahi. Admin link share na karein.
- Koi 2FA / IP allowlist nahi hai (Hamad ki hidayat) — is liye admin
  password strong rakhein aur hash/secret kabhi chat mein na bhejein.
- Har API route login + ownership check karti hai; write routes trial/
  subscription gate se bhi guzarti hain (server-side, sirf UI par bharosa nahi).
- Secret values (DATABASE_URL, SESSION_SECRET, ADMIN_*) sirf Vercel env mein.

## Local chalana

```bash
npm install
cp .env.example .env.local   # DATABASE_URL + SESSION_SECRET bharein
npm run dev                  # http://localhost:3000
npm run build                # production build check
npm run typecheck
```

Admin panel local: `cd admin-panel && npm install && npm run dev`
(http://localhost:3002, env `admin-panel/.env.example` dekhein).

## Files

- `app/page.tsx` — landing page (SEO, pricing, FAQ, WhatsApp DEMO CTA)
- `app/app/page.tsx` + `components/CommitteeApp.tsx` — app UI
  (auth screen, dashboard, committees, baari, payments, reminders, summary)
- `app/api/` — auth, data, committees/members/payments CRUD, demo, import
- `lib/committee.ts` — data shapes, hisaab helpers, demo seed
- `lib/db.ts` — Neon client + self-migrating schema
- `lib/auth.ts` — password hash, session, trial/subscription gate
- `lib/server.ts` — ownership-checked data load, demo seed, login lockout
- `db/schema.sql` — schema reference
- `admin-panel/` — alag admin app (apna README wahan hai)

## Aglay phase ke ideas (abhi nahi)

- Member view-only link (member apna hisaab bina account dekhe)
- Easypaisa/JazzCash payment proof upload + khud renew
- Password bhool jane par WhatsApp se reset (abhi Hamad admin se madad kare)
- Committee calculator tool HisabYaar par, wahan se leads yahan
