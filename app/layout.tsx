import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://committeeyaar.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "CommitteeYaar — Committee/BC Hisaab App Pakistan",
  description:
    "Committee, BC aur kameti ka hisaab bina register ke. Members, baari schedule, qist paid/pending aur WhatsApp reminder — sab ek app mein. 14 din FREE, phir Rs. 499/month. Committee manager app for Pakistan organizers.",
  keywords: [
    "committee app pakistan",
    "bc manager",
    "kameti app",
    "committee hisaab",
    "committee organizer app",
    "bc hisaab kitab",
    "committee reminder whatsapp",
  ],
  openGraph: {
    title: "CommitteeYaar — Committee ka hisaab, bina register ke",
    description:
      "Members, baari, qist aur pending hisaab ek jagah. WhatsApp reminder ek tap par. 14 din FREE try karein.",
    url: SITE_URL,
    siteName: "CommitteeYaar",
    locale: "ur_PK",
    type: "website",
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ur">
      <body>
        <header className="site-header">
          <div className="wrap">
            <Link href="/" className="logo" aria-label="CommitteeYaar home">
              <span className="logo-mark">C</span>
              Committee<span>Yaar</span>
            </Link>
            <nav className="header-actions">
              <Link href="/#features" className="header-link">Features</Link>
              <Link href="/#pricing" className="header-link">Price</Link>
              <Link href="/#faq" className="header-link">Sawal Jawab</Link>
              <Link href="/app" className="btn btn-primary btn-sm">Demo App Kholein</Link>
            </nav>
          </div>
        </header>
        {children}
        <footer className="site-footer">
          <div className="wrap">
            <div>
              <Link href="/" className="logo" style={{ fontSize: "1.1rem" }}>
                <span className="logo-mark" style={{ width: 32, height: 32, fontSize: "0.9rem" }}>C</span>
                Committee<span>Yaar</span>
              </Link>
              <p className="footer-note" style={{ marginTop: 12 }}>
                CommitteeYaar sirf hisaab aur reminder ka tool hai — paisa app mein jama nahi hota,
                paisa hamesha aap ke paas aur members ke darmiyan rehta hai, jaisay pehle tha.
              </p>
            </div>
            <div>
              <p><strong>Demo ke liye WhatsApp:</strong> 0335-9635567</p>
              <p style={{ marginTop: 6 }}>14 din FREE · Phir Rs. 499/month · Unlimited committees</p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
