# CommitteeYaar Admin Panel — sirf Hamad ke liye

Bilkul alag app: apna `package.json`, apna Vercel project, main website wala
hi Neon database. Main website par is ka **koi link nahi** hai aur ye
`noindex` hai (robots.txt bhi sab block karta hai). Link kisi ko na dein.

## Kya hota hai yahan

- **Dashboard:** total organizers, paid, active trial, expired, blocked,
  committees (asli/demo), 7 din ke signups, monthly income andaza
  (paid x Rs. 499), aur **3 din mein khatam honay walay** ki list tayyar
  WhatsApp reminder button ke saath.
- **Organizers:** naam/number search, status (Paid/Trial/Expired/Blocked),
  committees/members count, trial/package dates. Naam par click se detail
  (us ki committees, qist, total jama).
- **Actions:** **+30 din Renew** (Rs. 499 milne par), **+7 din** trial barhayein,
  **Block/Unblock**, **Delete** (do dafa confirm), organizer ko WhatsApp.
- **Audit Log:** har renew/block/delete/login/password-setup ka record waqt ke saath.
- **Password Badlein:** purana password de kar naya admin password.

Renew logic: jo date baad mein hai (trial ya package) wahan se +30 din;
expire ho chuka ho to aaj se +30 din. Renew par blocked bhi khul jata hai.

## Deploy (alag Vercel project)

1. GitHub repo `committeeyaar` ko Vercel mein **Add New Project** se import
   karein, **Root Directory = `admin-panel`** rakhein. Naam maslan
   `committeeyaar-admin`.
2. Env (Production) sirf teen: `DATABASE_URL` (wohi Neon pooled string),
   `ADMIN_SESSION_SECRET` (alag random secret), `ADMIN_PHONE=03359635567`.
   Detail `.env.example` mein. **Password/hash env mein nahi dalna** —
   hash banane ya password kahin bhejne ki zaroorat nahi.
3. Deploy karein aur **foran khud panel khol kar pehli-dafa setup mukammal
   karein**: setup screen par admin number + naya password (kam az kam 8
   characters, dobara confirm) likhein. Password ka hash database ki
   `admin_settings` table mein save ho jata hai aur setup hamesha ke liye
   band ho jata hai. **Ye step link kisi ko share karne se pehle lazmi
   karein** (waise bhi admin link kabhi public/share nahi karna).
4. Us ke baad normal login hai (number + password). Password badalna ho to
   panel mein **Password Badlein** tab hai (purana password lazmi).

Tables (`admin_settings`, `admin_actions`) panel khud bana leta hai —
main site pehle khulna zaroori nahi, lekin dashboard ka data organizers ke
signups ke baad hi dikhega. Koi 2FA / IP allowlist nahi hai (Hamad ki
hidayat): admin password strong rakhein aur mehfooz jagah likh lein —
bhool jayein to database ki `admin_settings` table se `password_hash`
row delete karne par setup screen dobara aa jayegi (sirf Neon console se,
link phir bhi share na karein). Secret/password kabhi chat mein na bhejein.

Legacy: purani deploy mein `ADMIN_PASSWORD_HASH` env set ho to wohi chalta
rahega aur setup band rahega; panel se password badalne par DB wala hash
override kar dega. `npm run hash-password` script sirf usi legacy surat
ke liye rakha hai, nayi deploy mein zaroorat nahi.

Local: `npm install && npm run dev` → http://localhost:3002
