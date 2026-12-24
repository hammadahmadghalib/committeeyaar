import type { Metadata } from "next";
import CommitteeApp from "@/components/CommitteeApp";

export const metadata: Metadata = {
  title: "CommitteeYaar App — Meri Committees ka Hisaab",
  description:
    "Mobile number se login karein — apni committee ka hisaab cloud mein safe: members, baari schedule, qist paid/pending aur WhatsApp reminders. 14 din FREE, demo committee tayyar milti hai.",
};

export default function AppPage() {
  return <CommitteeApp />;
}
