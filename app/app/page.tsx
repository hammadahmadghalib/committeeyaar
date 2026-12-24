import type { Metadata } from "next";
import CommitteeApp from "@/components/CommitteeApp";

export const metadata: Metadata = {
  title: "CommitteeYaar App — Meri Committees ka Hisaab",
  description:
    "Apni committee ka hisaab: members, baari schedule, qist paid/pending aur WhatsApp reminders. Demo committee pehle se bani hui hai.",
};

export default function AppPage() {
  return <CommitteeApp />;
}
