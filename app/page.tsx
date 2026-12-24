import Link from "next/link";
import { demoWaLink } from "@/lib/committee";

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "CommitteeYaar",
  applicationCategory: "FinanceApplication",
  operatingSystem: "Web",
  description:
    "Committee, BC aur kameti ka hisaab rakhne wali app Pakistan ke organizers ke liye. Members, baari schedule, qist tracking aur WhatsApp reminders.",
  offers: { "@type": "Offer", price: "499", priceCurrency: "PKR" },
};

function Icon({ d }: { d: string }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

const problems = [
  {
    title: "Register gum, hisaab gum",
    text: "Saara hisaab ek copy mein hota hai. Copy idhar udhar ho jaye to kis ne diya, kis ka baaki hai — kisi ko yaad nahi rehta.",
    d: "M4 19.5A2.5 2.5 0 0 1 6.5 17H20 M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z",
  },
  {
    title: "Har month wohi phone calls",
    text: "Qist ki date aati hai to har member ko alag call ya message. Kis ko kaha, kis ne wada kiya — ye bhi yaad rakhna parta hai.",
    d: "M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z",
  },
  {
    title: "Baari par behes",
    text: "\"Meri baari pehle thi\" — jab likha hua saaf na ho to doston aur rishtedaron mein bhi narazgi ho jati hai.",
    d: "M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2 M23 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75",
  },
];

const features = [
  {
    title: "Baari schedule khud ban jata hai",
    text: "Members aur qist likhein, app har month ki baari aur payout amount (qist x members) khud bana deti hai. Tarteeb badalni ho to ek tap.",
    d: "M8 2v4 M16 2v4 M3 10h18 M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z",
  },
  {
    title: "Paid, partial, pending — saaf nazar",
    text: "Har member ke samne nishan: qist aa gayi, aadhi aayi, ya baaki hai. Partial payment bhi likh sakte hain, date ke saath.",
    d: "M22 11.08V12a10 10 0 1 1-5.93-9.14 M22 4 12 14.01l-3-3",
  },
  {
    title: "WhatsApp reminder ek tap par",
    text: "Pending member ke samne button dabayein, Roman Urdu reminder tayyar likha milta hai — naam, amount aur month ke saath. Bas send karein.",
    d: "M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z",
  },
  {
    title: "Ek se zyada committees",
    text: "Mohalla wali, office wali, family wali — jitni committees chalati hain, sab ek hi jagah. Dashboard par sab ka hisaab ek nazar mein.",
    d: "M12 2 2 7l10 5 10-5-10-5z M2 17l10 5 10-5 M2 12l10 5 10-5",
  },
  {
    title: "Monthly summary WhatsApp group mein",
    text: "Month ka hisaab ek button se copy karein aur committee ke WhatsApp group mein paste kar dein. Sab ko saaf pata, koi sawal nahi.",
    d: "M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8 M16 6l-4-4-4 4 M12 2v13",
  },
  {
    title: "Backup aap ke paas",
    text: "Hisaab cloud mein safe rehta hai — phone badle ya gum ho jaye, naye phone par login karke poora hisaab wapas. Backup file bhi download ho jati hai.",
    d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4 M7 10l5 5 5-5 M12 15V3",
  },
];

const faqs = [
  {
    q: "Kya paisa app mein jama hota hai?",
    a: "Nahi. CommitteeYaar sirf hisaab aur reminder ka tool hai. Paisa jaisay pehle cash ya Easypaisa/JazzCash se aap ko milta tha, waisay hi milega. App bas ye yaad rakhti hai kis ne diya aur kis ka baaki hai — is liye koi bank account ya CNIC nahi chahiye.",
  },
  {
    q: "Main committee chalati hoon, kya ye mere liye hai?",
    a: "Bilkul, ye app khaas tor par committee chalane walay ke liye bani hai — mohalla, office ya family committee. Members ko kuch install nahi karna — aap apne account se hisaab rakhti/rakhte hain (kisi bhi phone se login), aur reminder WhatsApp par jata hai.",
  },
  {
    q: "14 din free ke baad kya hoga?",
    a: "14 din poori app free use karein. Pasand aaye to Rs. 499/month mein unlimited committees chalti rahengi — ek committee ki ek qist se bhi kam. Na pasand aaye to koi charge nahi, hisaab export karke rakh lein.",
  },
  {
    q: "Agar koi member aadhi qist de to?",
    a: "Partial payment likh sakte hain — maslan Rs. 10,000 ki qist mein Rs. 5,000 aa gaya to app dikhayegi ke Rs. 5,000 baaki hai, aur reminder mein bhi sirf baaki amount jayega.",
  },
  {
    q: "Baari ki tarteeb badal sakti hai?",
    a: "Ji haan. Kisi member ko zaroorat par jaye to baari upar neeche kar sakte hain, schedule foran update ho jata hai aur sab ko saaf nazar aata hai.",
  },
  {
    q: "Demo kaisay milega?",
    a: "Upar \"14 din FREE Shuru Karein\" dabayein, mobile number se account banayein — demo committee tayyar milegi, khud chala kar dekhein. Ya WhatsApp par DEMO likh kar bhejein, hum samjha dein ge.",
  },
];

export default function LandingPage() {
  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <section className="hero">
        <div className="wrap hero-grid">
          <div>
            <span className="eyebrow">Pakistan ki committee organizers ke liye</span>
            <h1>Committee ka hisaab, <em>bina register ke</em></h1>
            <p className="lead">
              Members, baari, qist aur pending hisaab — sab aap ke phone mein saaf likha hua.
              Kis ne diya, kis ka baaki hai, is month baari kis ki hai: ek nazar mein pata.
              Aur pending member ko WhatsApp reminder sirf ek tap par.
            </p>
            <div className="hero-cta">
              <Link href="/app" className="btn btn-primary btn-lg">14 din FREE Shuru Karein</Link>
              <a href={demoWaLink()} target="_blank" rel="noopener noreferrer" className="btn btn-wa btn-lg">
                WhatsApp par DEMO mangein
              </a>
            </div>
            <ul className="hero-points">
              <li><span className="tick">✓</span> 14 din bilkul FREE</li>
              <li><span className="tick">✓</span> Paisa app mein nahi, aap ke paas</li>
              <li><span className="tick">✓</span> Members ko kuch install nahi karna</li>
            </ul>
          </div>

          <div className="phone-card" aria-hidden="true">
            <div className="pc-head">
              <span className="pc-title">Mohalla Committee</span>
              <span className="chip chip-baari">Baari: Maryam Bibi</span>
            </div>
            <div className="pc-stat">
              <small>Is month jama ho gaya</small>
              <strong>Rs. 65,000 <span style={{ fontSize: "1rem", opacity: 0.8 }}>/ Rs. 100,000</span></strong>
              <div className="pc-bar"><i /></div>
            </div>
            <div className="pc-row">
              <div><div className="who">Fatima Baji</div><div className="sub">Qist Rs. 10,000</div></div>
              <span className="chip chip-paid">✓ Paid</span>
            </div>
            <div className="pc-row">
              <div><div className="who">Shazia Bano</div><div className="sub">Rs. 5,000 mil gaya</div></div>
              <span className="chip chip-partial">Rs. 5,000 baaki</span>
            </div>
            <div className="pc-row">
              <div><div className="who">Rabia Noor</div><div className="sub">Qist Rs. 10,000</div></div>
              <span className="chip chip-pending">Pending</span>
            </div>
            <div className="pc-row">
              <div><div className="who">Saima Iqbal</div><div className="sub">Qist Rs. 10,000</div></div>
              <span className="chip chip-pending">Pending</span>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <h2>Register wala hisaab, ye teen maslay roz</h2>
          <p className="sub">
            Committee chalana khidmat bhi hai aur zimmedari bhi. Hisaab saaf na ho to
            mehnat aap ki, aur sawal bhi aap par.
          </p>
          <div className="cards cols-3">
            {problems.map((p) => (
              <article className="card problem" key={p.title}>
                <div className="icon"><Icon d={p.d} /></div>
                <h3>{p.title}</h3>
                <p>{p.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section alt" id="features">
        <div className="wrap">
          <h2>CommitteeYaar ye sab sambhal leta hai</h2>
          <p className="sub">
            Aap committee chalati rahein jaisay pehle chalati theen — paisa cash ya Easypaisa par,
            baari apni marzi se. App sirf hisaab aur yaad-dahani ka kaam karti hai.
          </p>
          <div className="cards cols-3">
            {features.map((f) => (
              <article className="card" key={f.title}>
                <div className="icon"><Icon d={f.d} /></div>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="center">
            <h2>Shuru karna bohat asaan hai</h2>
            <p className="sub">Teen minute mein pehli committee tayyar.</p>
          </div>
          <div className="cards cols-3 steps">
            <article className="card">
              <div className="step-num">1</div>
              <h3>Committee banayein</h3>
              <p>Naam, monthly qist aur shuru ka month likhein. Members ke naam ek ek line mein daal dein.</p>
            </article>
            <article className="card">
              <div className="step-num">2</div>
              <h3>Baari set karein</h3>
              <p>App baari schedule khud bana deti hai — kis month kis ko kitna milega, sab saaf table mein.</p>
            </article>
            <article className="card">
              <div className="step-num">3</div>
              <h3>Qist aaye to tick karein</h3>
              <p>Jo de de, paid mark kar dein. Jo reh jaye, usay ek tap par WhatsApp reminder bhej dein.</p>
            </article>
          </div>
        </div>
      </section>

      <section className="section alt" id="pricing">
        <div className="wrap center">
          <h2>Price seedhi aur saaf</h2>
          <p className="sub">Koi hidden charge nahi. Pehle 14 din free chala kar dekhein, phir faisla karein.</p>
          <article className="card price-card">
            <span className="price-badge">14 DIN FREE</span>
            <div className="price-big">Rs. 499 <small>/ month</small></div>
            <p style={{ color: "var(--muted)", fontWeight: 600 }}>per organizer — ek qist se bhi kam</p>
            <ul className="price-list">
              <li><span className="tick">✓</span> Unlimited committees</li>
              <li><span className="tick">✓</span> Unlimited members</li>
              <li><span className="tick">✓</span> Baari schedule + payout hisaab</li>
              <li><span className="tick">✓</span> WhatsApp reminders ek tap par</li>
              <li><span className="tick">✓</span> Monthly summary + backup export</li>
              <li><span className="tick">✓</span> WhatsApp par support</li>
            </ul>
            <a href={demoWaLink()} target="_blank" rel="noopener noreferrer" className="btn btn-wa btn-lg btn-block">
              WhatsApp par DEMO likhein
            </a>
            <p style={{ marginTop: 12, color: "var(--muted)", fontSize: "0.9rem" }}>
              Ya pehle <Link href="/app" style={{ color: "var(--green-800)", fontWeight: 800 }}>free account bana kar demo committee chala kar dekhein</Link> — sirf mobile number chahiye.
            </p>
          </article>
        </div>
      </section>

      <section className="section" id="faq">
        <div className="wrap">
          <div className="center">
            <h2>Aksar poochay janay walay sawal</h2>
          </div>
          <div className="faq">
            {faqs.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div className="cta-band">
            <h2>Is month ki committee, register ke baghair</h2>
            <p>
              Demo committee pehle se bani hui hai — kholein, qist paid mark karein,
              reminder bhejein, aur dekhein hisaab kitna asaan ho jata hai.
            </p>
            <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
              <Link href="/app" className="btn btn-lg" style={{ background: "#fff", color: "var(--green-900)" }}>
                14 din FREE Shuru Karein
              </Link>
              <a href={demoWaLink()} target="_blank" rel="noopener noreferrer" className="btn btn-wa btn-lg">
                WhatsApp: 0335-9635567
              </a>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
