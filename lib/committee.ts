// CommitteeYaar — data model, seed demo data aur hisaab helpers.
// MVP mein data browser ke localStorage mein rehta hai.
// Next phase mein yehi shapes Neon Postgres tables ban jayengi:
// committees, members, payments (+ organizer account / subscription).

export type Member = {
  id: string;
  name: string;
  phone: string; // WhatsApp number, maslan 0300-1234567
};

export type Committee = {
  id: string;
  name: string;
  qist: number; // har member ki monthly qist (Rs)
  startMonth: string; // "YYYY-MM"
  members: Member[];
  payoutOrder: string[]; // member ids, baari ki tarteeb mein
  isDemo?: boolean;
  createdAt: string;
};

export type Payment = {
  id: string;
  committeeId: string;
  memberId: string;
  monthIndex: number; // 0 = pehla month (startMonth)
  amount: number; // Rs — partial payment par qist se kam
  date: string; // "YYYY-MM-DD"
  note?: string;
};

export type AppData = {
  version: 1;
  committees: Committee[];
  payments: Payment[];
};

export const STORAGE_KEY = "committeeyaar-data-v1";
export const DEMO_WHATSAPP = "923359635567";

export function uid(): string {
  return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
}

export function formatRs(amount: number): string {
  return "Rs. " + Math.round(amount).toLocaleString("en-PK");
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** "2026-12" + 2 -> "February 2027" */
export function monthLabel(startMonth: string, index: number): string {
  const [y, m] = startMonth.split("-").map(Number);
  const d = new Date(y, m - 1 + index, 1);
  return `${MONTH_NAMES[d.getMonth()]} ${d.getFullYear()}`;
}

export function monthShort(startMonth: string, index: number): string {
  const [y, m] = startMonth.split("-").map(Number);
  const d = new Date(y, m - 1 + index, 1);
  return `${MONTH_NAMES[d.getMonth()].slice(0, 3)} ${String(d.getFullYear()).slice(2)}`;
}

/** Aaj ke month ka index committee ke start se. Negative = abhi shuru nahi hui. */
export function currentMonthIndex(committee: Committee, now = new Date()): number {
  const [y, m] = committee.startMonth.split("-").map(Number);
  return (now.getFullYear() - y) * 12 + (now.getMonth() - (m - 1));
}

export function thisMonthKey(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export function addMonthsKey(key: string, delta: number): string {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function todayKey(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function prettyDate(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getDate()} ${MONTH_NAMES[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`;
}

/** 0300-1234567 -> 923001234567 (wa.me ke liye) */
export function waNumber(phone: string): string {
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) digits = "92" + digits.slice(1);
  else if (digits.length === 10 && digits.startsWith("3")) digits = "92" + digits;
  return digits;
}

export function waLink(phone: string, text: string): string {
  return `https://wa.me/${waNumber(phone)}?text=${encodeURIComponent(text)}`;
}

export function demoWaLink(): string {
  return waLink(
    DEMO_WHATSAPP,
    "Assalam o Alaikum! Mujhe CommitteeYaar ka DEMO chahiye. Main committee chalati/chalata hoon aur hisaab app mein rakhna chahti/chahta hoon."
  );
}

export function reminderText(committee: Committee, member: Member, monthIndex: number, remaining: number): string {
  return (
    `Assalam o Alaikum ${member.name}! ` +
    `${committee.name} ki ${monthLabel(committee.startMonth, monthIndex)} wali qist ${formatRs(remaining)} baaki hai. ` +
    `Meherbani karke jald bhej dein taake is month ki baari time par ho jaye. Shukriya!`
  );
}

// ---------- Hisaab helpers ----------

export function paidAmount(data: AppData, committeeId: string, memberId: string, monthIndex: number): number {
  return data.payments
    .filter((p) => p.committeeId === committeeId && p.memberId === memberId && p.monthIndex === monthIndex)
    .reduce((sum, p) => sum + p.amount, 0);
}

export type PayStatus = "paid" | "partial" | "pending";

export function payStatus(committee: Committee, paid: number): PayStatus {
  if (paid >= committee.qist) return "paid";
  if (paid > 0) return "partial";
  return "pending";
}

export function collectedInMonth(data: AppData, committee: Committee, monthIndex: number): number {
  return data.payments
    .filter((p) => p.committeeId === committee.id && p.monthIndex === monthIndex)
    .reduce((sum, p) => sum + p.amount, 0);
}

export function payoutAmount(committee: Committee): number {
  return committee.qist * committee.members.length;
}

export function memberById(committee: Committee, id: string): Member | undefined {
  return committee.members.find((m) => m.id === id);
}

/** Baari kis ki hai diye gaye month mein (undefined agar committee khatam / order khaali) */
export function baariMember(committee: Committee, monthIndex: number): Member | undefined {
  const id = committee.payoutOrder[monthIndex];
  return id ? memberById(committee, id) : undefined;
}

export function isActive(committee: Committee, now = new Date()): boolean {
  const idx = currentMonthIndex(committee, now);
  return idx >= 0 && idx < committee.members.length;
}

export function monthlySummaryText(data: AppData, committee: Committee, monthIndex: number): string {
  const label = monthLabel(committee.startMonth, monthIndex);
  const collected = collectedInMonth(data, committee, monthIndex);
  const total = payoutAmount(committee);
  const baari = baariMember(committee, monthIndex);
  const pendingLines: string[] = [];
  for (const member of committee.members) {
    const paid = paidAmount(data, committee.id, member.id, monthIndex);
    const remaining = committee.qist - paid;
    if (remaining > 0) {
      pendingLines.push(`- ${member.name}: ${formatRs(remaining)} baaki${paid > 0 ? ` (${formatRs(paid)} mil gaya)` : ""}`);
    }
  }
  const lines = [
    `${committee.name} — ${label}`,
    `Qist: ${formatRs(committee.qist)} x ${committee.members.length} members`,
    `Jama ho gaya: ${formatRs(collected)} / ${formatRs(total)}`,
    baari ? `Is month ki baari: ${baari.name} (${formatRs(total)})` : "",
    pendingLines.length ? `Pending:\n${pendingLines.join("\n")}` : "Sab members ki qist aa gayi hai. Alhamdulillah!",
    "",
    "— CommitteeYaar se bheja gaya hisaab",
  ];
  return lines.filter(Boolean).join("\n");
}

// ---------- Seed demo data ----------

export function seedData(now = new Date()): AppData {
  const start1 = addMonthsKey(thisMonthKey(now), -2); // 2 month pehle shuru
  const names1 = [
    "Fatima Baji", "Ayesha Khan", "Maryam Bibi", "Zainab Tariq", "Hira Shahid",
    "Nadia Aslam", "Shazia Bano", "Rabia Noor", "Saima Iqbal", "Bushra Khalid",
  ];
  const members1: Member[] = names1.map((name, i) => ({
    id: `demo-m${i + 1}`,
    name,
    phone: `0300-00000${String(i + 1).padStart(2, "0")}`,
  }));
  const committee1: Committee = {
    id: "demo-committee-1",
    name: "Mohalla Committee",
    qist: 10000,
    startMonth: start1,
    members: members1,
    payoutOrder: members1.map((m) => m.id),
    isDemo: true,
    createdAt: todayKey(now),
  };

  const start2 = addMonthsKey(thisMonthKey(now), -1);
  const names2 = ["Ali Raza", "Usman Ghani", "Bilal Ahmed", "Hamza Sheikh", "Omar Farooq", "Danish Iqbal"];
  const members2: Member[] = names2.map((name, i) => ({
    id: `demo-o${i + 1}`,
    name,
    phone: `0321-00000${String(i + 1).padStart(2, "0")}`,
  }));
  const committee2: Committee = {
    id: "demo-committee-2",
    name: "Office Committee",
    qist: 5000,
    startMonth: start2,
    members: members2,
    payoutOrder: members2.map((m) => m.id),
    isDemo: true,
    createdAt: todayKey(now),
  };

  const payments: Payment[] = [];
  const addPay = (c: Committee, member: Member, monthIndex: number, amount: number, dayOffset: number) => {
    const [y, m] = c.startMonth.split("-").map(Number);
    const d = new Date(y, m - 1 + monthIndex, Math.min(dayOffset, 28));
    payments.push({
      id: uid() + payments.length,
      committeeId: c.id,
      memberId: member.id,
      monthIndex,
      amount,
      date: todayKey(d),
    });
  };

  // Mohalla: month 0 sab paid, month 1 sab paid siwaye ek partial, current month 6 paid, 1 partial, 3 pending
  members1.forEach((member, i) => addPay(committee1, member, 0, 10000, 3 + i));
  members1.forEach((member, i) => {
    if (member.name === "Shazia Bano") addPay(committee1, member, 1, 6000, 12);
    else addPay(committee1, member, 1, 10000, 2 + i);
  });
  members1.forEach((member, i) => {
    if (i < 6) addPay(committee1, member, 2, 10000, 2 + i);
    else if (i === 6) addPay(committee1, member, 2, 5000, 9);
  });

  // Office: month 0 sab paid, current month 4 paid, 2 pending
  members2.forEach((member, i) => addPay(committee2, member, 0, 5000, 4 + i));
  members2.forEach((member, i) => {
    if (i < 4) addPay(committee2, member, 1, 5000, 3 + i);
  });

  return { version: 1, committees: [committee1, committee2], payments };
}

export function loadData(): AppData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return seedData();
    const parsed = JSON.parse(raw) as AppData;
    if (!parsed || !Array.isArray(parsed.committees) || !Array.isArray(parsed.payments)) return seedData();
    return parsed;
  } catch {
    return seedData();
  }
}

export function saveData(data: AppData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // storage full / private mode — demo phir bhi chalta rahe
  }
}

export function isValidAppData(value: unknown): value is AppData {
  if (!value || typeof value !== "object") return false;
  const v = value as Partial<AppData>;
  return Array.isArray(v.committees) && Array.isArray(v.payments);
}
