# CommitteeYaar — Committee/BC Hisaab App Pakistan

Committee, BC aur kameti chalane walon ke liye hisaab aur reminder tool.
**Positioning:** ye sirf record/reminder tool hai — paisa app mein jama nahi hota,
paisa organizer aur members ke darmiyan rehta hai (cash / Easypaisa / JazzCash jaisay pehle).
Isi liye koi fintech license, bank account ya CNIC nahi chahiye.

- **Target:** mohalla / office / family committee organizers, khaas tor par khawateen jo committees chalati hain
- **Price:** 14 din FREE, phir **Rs. 499/month** per organizer, unlimited committees
- **Demo WhatsApp:** 0335-9635567 (`wa.me/923359635567`, DEMO text prefilled)

## Kya bana hai (MVP)

**Landing `/`** — hero "Committee ka hisaab, bina register ke", problem/solution,
features, 3 steps, pricing, FAQ, WhatsApp DEMO CTA, SEO metadata + JSON-LD.

**App `/app`** — sab kuch working, data browser `localStorage` mein:

- Dashboard: total committees, is month jama vs pending, agla payout kis ka
- Committees list + nayi committee (naam, monthly qist, members count, start month,
  naam/number ek line mein ek member — baari tarteeb wohi)
- Committee detail:
  - Baari schedule table (month, kis ki baari, payout = qist x members, tarteeb upar/neeche)
  - Month-wise qist hisaab: paid / partial / pending, qist likhein (amount + date + note)
  - Pending member ko ek tap WhatsApp reminder (Roman Urdu, amount + committee + month prefilled)
  - Poora hisaab grid (members x months, ✓ / ◐ / —)
  - Member add/edit/nikaalein, member history (total diya, baari, pending months, entry delete)
  - Monthly summary copy / WhatsApp share / print
- Backup export/import JSON, demo data reset/delete
- Seed demo: "Mohalla Committee" 10 members x Rs. 10,000 (2 month history, current month
  6 paid / 1 partial / 3 pending) + "Office Committee" 6 x Rs. 5,000. Demo dates aaj ke
  month ke hisaab se khud banti hain, is liye demo hamesha zinda lagta hai.

Roman Urdu UI, mobile-first, emerald theme. Stack: Next.js 15 + TypeScript,
koi database nahi (MVP), static deploy.

## Chalana / Build

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # production build check
npm run start
```

## Deploy (GitHub + Vercel)

1. GitHub par naya repo banayein: `committeeyaar` (hammadahmadghalib ke account mein),
   is folder ki saari files upload karein (`node_modules` aur `.next` nahi — `.gitignore` set hai).
2. Vercel mein **Add New Project** → repo import karein → framework Next.js khud detect hoga →
   Deploy. Koi env variable zaroori nahi.
3. Vercel project settings mein domain `committeeyaar.vercel.app` confirm karein
   (agar taken ho to `committeeyaar-pk.vercel.app`).
4. (Optional) Env `NEXT_PUBLIC_SITE_URL=https://committeeyaar.vercel.app` set karke redeploy —
   SEO/OG links sahi domain par ho jayenge.
5. Google Search Console mein property add karke sitemap submit karein
   (pehle `app/sitemap.ts` / robots add karna hoga — next phase chhota kaam hai,
   ya HisabYaar wali pattern copy kar lein).

## Data model (next phase ke liye tayyar)

`lib/committee.ts` mein shapes waisi hi hain jaisi Neon tables banengi:

- `Committee` — id, name, qist, startMonth, members[], payoutOrder[]
- `Member` — id, name, phone
- `Payment` — id, committeeId, memberId, monthIndex, amount, date, note

localStorage key: `committeeyaar-data-v1`. Backup JSON isi shape mein export/import hota hai,
taake cloud par shift karte waqt purana demo data import ho sakay.

## Next-phase roadmap

1. **Accounts + cloud sync** — phone number login (OTP ya password), Neon Postgres
   (`DATABASE_URL`, `SESSION_SECRET` env — `.env.example` dekhein), Dukaan Bill production
   wali pattern: main site + alag admin panel.
2. **Subscription** — 14 din trial ke baad Rs. 499/month; payment Easypaisa/JazzCash
   screenshot proof upload + admin approve (shuru mein manual, yehi Pakistan mein chalta hai).
3. **Member view-only link** — har committee ka ek share link jahan member apna hisaab
   aur baari dekh sakay (login nahi). Yehi sab se bara trust/feature hoga: "mera hisaab khud dekho".
4. **Payment proof upload** — member Easypaisa/JazzCash screenshot bhejay, organizer approve kare,
   qist khud paid mark ho jaye.
5. **Admin panel** — organizers list, trial/subscription status, block/renew, bilkul
   Dukaan Bill admin ki tarah alag deployment par.
6. **Reminders** — due date se pehle auto WhatsApp reminder list (shuru mein ek tap wala
   maujooda tareeqa hi kaafi hai; official WhatsApp API baad mein, cost dekh kar).
7. **SEO pages** — "committee hisaab app", "BC manager Pakistan" par landing sections +
   HisabYaar par committee calculator tool jo yahan leads bheje.

## Files

```
app/page.tsx              Landing page
app/app/page.tsx          App route (/app)
app/layout.tsx            Header/footer + SEO metadata
app/globals.css           Poora design system (emerald, mobile-first, print styles)
app/icon.svg              Favicon/logo mark
components/CommitteeApp.tsx  Dashboard + detail + saaray modals (client)
lib/committee.ts          Types, seed demo, hisaab helpers, WhatsApp links, storage
```
