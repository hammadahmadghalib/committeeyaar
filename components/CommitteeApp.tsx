"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AppData, Committee, Member, Payment,
  baariMember, collectedInMonth, currentMonthIndex, demoWaLink, formatRs, isActive,
  isValidAppData, memberById, monthLabel, monthShort,
  monthlySummaryText, paidAmount, payStatus, payoutAmount, prettyDate,
  reminderText, thisMonthKey, todayKey, uid, waLink,
} from "@/lib/committee";

type UserInfo = {
  id: string; name: string; phone: string;
  trialEndsAt: string; subscriptionEndsAt: string | null; accessEndsAt: string;
  status: "blocked" | "paid" | "trial" | "expired";
  canWrite: boolean; daysRemaining: number; blocked: boolean;
};

type Phase = "loading" | "setup" | "auth" | "blocked" | "ready";

async function api(path: string, opts?: RequestInit) {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...opts,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(body.error || "Kuch masla ho gaya. Dobara try karein.") as Error & {
      status?: number; setup?: boolean; blocked?: boolean;
    };
    err.status = res.status;
    err.setup = Boolean(body.setup);
    err.blocked = Boolean(body.blocked);
    throw err;
  }
  return body;
}

const RENEW_TEXT =
  "Rs. 499 Easypaisa/JazzCash par bhejein, screenshot WhatsApp 0335-9635567 par bhejein, 30 din renew ho jayega.";

type View = { type: "home" } | { type: "committee"; id: string };
type Modal =
  | { type: "create" }
  | { type: "editCommittee"; id: string }
  | { type: "member"; committeeId: string; memberId?: string }
  | { type: "payment"; committeeId: string; memberId: string; monthIndex: number }
  | { type: "history"; committeeId: string; memberId: string }
  | { type: "password" }
  | null;

function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";
}

function StatusChip({ committee, paid }: { committee: Committee; paid: number }) {
  const status = payStatus(committee, paid);
  if (status === "paid") return <span className="chip chip-paid">✓ Paid</span>;
  if (status === "partial") return <span className="chip chip-partial">{formatRs(committee.qist - paid)} baaki</span>;
  return <span className="chip chip-pending">Pending</span>;
}

function ModalShell({ title, sub, onClose, children }: {
  title: string; sub?: string; onClose: () => void; children: React.ReactNode;
}) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <div>
            <h3>{title}</h3>
            {sub ? <p className="sub">{sub}</p> : null}
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Band karein">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function CommitteeApp() {
  const [phase, setPhase] = useState<Phase>("loading");
  const [user, setUser] = useState<UserInfo | null>(null);
  const [data, setData] = useState<AppData | null>(null);
  const [view, setView] = useState<View>({ type: "home" });
  const [modal, setModal] = useState<Modal>(null);
  const [toast, setToast] = useState("");
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);

  const applySession = (body: { user: UserInfo; data: AppData }) => {
    setUser(body.user);
    setData(body.data);
    setPhase("ready");
  };

  useEffect(() => {
    api("/api/data")
      .then(applySession)
      .catch((err: Error & { status?: number; setup?: boolean; blocked?: boolean }) => {
        if (err.setup) setPhase("setup");
        else if (err.blocked) setPhase("blocked");
        else setPhase("auth");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const committee = view.type === "committee" && data
    ? data.committees.find((c) => c.id === view.id)
    : undefined;

  useEffect(() => { setSelectedMonth(null); }, [view]);

  const dashboard = useMemo(() => {
    if (!data) return null;
    let collected = 0, expected = 0, pendingAmount = 0, pendingMembers = 0;
    let nextPayout: { committee: Committee; member: Member; monthIndex: number } | null = null;
    for (const c of data.committees) {
      const idx = currentMonthIndex(c);
      if (isActive(c)) {
        collected += collectedInMonth(data, c, idx);
        expected += payoutAmount(c);
        for (const m of c.members) {
          const remaining = c.qist - paidAmount(data, c.id, m.id, idx);
          if (remaining > 0) { pendingAmount += remaining; pendingMembers += 1; }
        }
      }
      for (let i = Math.max(idx, 0); i < c.members.length; i++) {
        const member = baariMember(c, i);
        if (member && (!nextPayout || i - idx < nextPayout.monthIndex - currentMonthIndex(nextPayout.committee))) {
          nextPayout = { committee: c, member, monthIndex: i };
        }
        break;
      }
    }
    return { collected, expected, pendingAmount, pendingMembers, nextPayout };
  }, [data]);

  const canWriteNow = Boolean(user?.canWrite);
  const guardWrite = (): boolean => {
    if (canWriteNow) return true;
    setToast(`Trial/package khatam hai — nayi entry band hai. ${RENEW_TEXT}`);
    return false;
  };
  const openModal = (m: Modal) => {
    if (m && m.type !== "history" && m.type !== "password" && !guardWrite()) return;
    setModal(m);
  };

  /** API mutation chalayein, fresh data lagayein, error toast mein dikhayein. */
  const mutate = async (
    fn: () => Promise<{ data: AppData; id?: string }>,
    successMsg?: string
  ): Promise<{ data: AppData; id?: string } | null> => {
    if (busy) return null;
    setBusy(true);
    try {
      const result = await fn();
      setData(result.data);
      if (successMsg) setToast(successMsg);
      return result;
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Kuch masla ho gaya. Dobara try karein.");
      return null;
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    await api("/api/auth/logout", { method: "POST" }).catch(() => null);
    setUser(null);
    setData(null);
    setView({ type: "home" });
    setModal(null);
    setPhase("auth");
  };

  if (phase === "loading") {
    return (
      <main className="app-shell"><div className="wrap">
        <div className="empty"><h3>CommitteeYaar load ho raha hai…</h3><p>Ek second, hisaab khul raha hai.</p></div>
      </div></main>
    );
  }
  if (phase === "setup") {
    return (
      <main className="app-shell"><div className="wrap">
        <div className="empty auth-card">
          <h3>App abhi setup ho rahi hai</h3>
          <p>Accounts wala system lag raha hai — aap ka hisaab cloud mein safe rahega aur kisi bhi phone se login ho sakega. Thori dair mein dobara try karein.</p>
          <a className="btn btn-wa" style={{ marginTop: 18 }} href={demoWaLink()} target="_blank" rel="noopener noreferrer">
            WhatsApp par DEMO mangein
          </a>
        </div>
      </div></main>
    );
  }
  if (phase === "blocked") {
    return (
      <main className="app-shell"><div className="wrap">
        <div className="empty auth-card">
          <h3>Account band hai</h3>
          <p>Madad ke liye WhatsApp 0335-9635567 par message karein.</p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap", marginTop: 18 }}>
            <a className="btn btn-wa" href={waLink("0335-9635567", "Assalam o Alaikum! Mera CommitteeYaar account band hai, madad chahiye.")} target="_blank" rel="noopener noreferrer">WhatsApp Karein</a>
            <button className="btn btn-ghost" onClick={logout}>Logout</button>
          </div>
        </div>
      </div></main>
    );
  }
  if (phase === "auth" || !data || !dashboard || !user) {
    return <AuthScreen onDone={applySession} />;
  }

  const hasDemo = data.committees.some((c) => c.isDemo);

  const exportBackup = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `committeeyaar-backup-${todayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setToast("Backup file download ho gayi. Sambhal kar rakhein.");
  };

  const importBackup = async (file: File) => {
    if (!guardWrite()) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (!isValidAppData(parsed)) { setToast("Ye file CommitteeYaar backup nahi lagti."); return; }
      if (!window.confirm("Backup load karne se maujooda hisaab is file walay hisaab se badal jayega. Theek hai?")) return;
      const result = await mutate(
        () => api("/api/import", { method: "POST", body: JSON.stringify({ data: parsed }) }),
        "Backup load ho gaya. Hisaab wapas aa gaya."
      );
      if (result) setView({ type: "home" });
    } catch {
      setToast("File parhi nahi gayi. Sahi backup file select karein.");
    }
  };

  const deleteDemo = async () => {
    if (!guardWrite()) return;
    if (!window.confirm("Demo committees delete kar dein? Aap ki apni banayi committees nahi urengi.")) return;
    const result = await mutate(
      () => api("/api/demo", { method: "POST", body: JSON.stringify({ action: "delete" }) }),
      "Demo data delete ho gaya. Ab apni committee banayein."
    );
    if (result) setView({ type: "home" });
  };

  const seedDemo = async () => {
    if (!guardWrite()) return;
    await mutate(
      () => api("/api/demo", { method: "POST", body: JSON.stringify({ action: "seed" }) }),
      "Demo committee load ho gayi."
    );
  };

  return (
    <main className="app-shell">
      <div className="wrap">
        {view.type === "home" && (
          <>
            <div className="app-top">
              <div>
                <h1>Assalam o Alaikum, {user.name}!</h1>
                <p className="sub">Aap ki committees ka hisaab — {monthLabel(thisMonthKey(), 0)} · {user.phone}</p>
              </div>
              <div className="toolbar no-print">
                <button className="btn btn-ghost btn-sm" onClick={exportBackup}>Backup Download</button>
                <button className="btn btn-ghost btn-sm" onClick={() => importRef.current?.click()}>Backup Load</button>
                <button className="btn btn-ghost btn-sm" onClick={() => setModal({ type: "password" })}>Password Badlein</button>
                <button className="btn btn-ghost btn-sm" onClick={logout}>Logout</button>
                <input
                  ref={importRef} type="file" accept="application/json,.json" hidden
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) void importBackup(f); e.target.value = ""; }}
                />
                <button className="btn btn-primary" onClick={() => openModal({ type: "create" })}>+ Nayi Committee</button>
              </div>
            </div>

            {!user.canWrite ? (
              <div className="renew-banner" role="alert">
                <div>
                  <strong>Aap ka {user.status === "expired" ? "free trial / package" : "package"} khatam ho gaya hai.</strong>
                  <p>Hisaab dekh sakte hain, lekin nayi entry band hai. {RENEW_TEXT}</p>
                </div>
                <a className="btn btn-wa btn-sm" href={waLink("0335-9635567", "Assalam o Alaikum! Maine CommitteeYaar ke Rs. 499 bhej diye hain, screenshot bhej raha/rahi hoon. Mera number: " + user.phone)} target="_blank" rel="noopener noreferrer">
                  WhatsApp par Screenshot Bhejein
                </a>
              </div>
            ) : user.daysRemaining <= 3 ? (
              <div className="trial-banner" role="status">
                <span>
                  {user.status === "trial" ? "Free trial" : "Package"} khatam honay mein sirf <strong>{user.daysRemaining} din</strong> baaki hain.
                  Renew ke liye: {RENEW_TEXT}
                </span>
                <a className="btn btn-wa btn-sm" href={waLink("0335-9635567", "Assalam o Alaikum! CommitteeYaar renew karna hai, Rs. 499 bhej raha/rahi hoon. Mera number: " + user.phone)} target="_blank" rel="noopener noreferrer">
                  Renew Karein
                </a>
              </div>
            ) : (
              <div className="trial-banner subtle" role="status">
                <span>{user.status === "trial" ? "Free trial" : "Package"}: <strong>{user.daysRemaining} din</strong> baaki · Hisaab cloud mein safe hai, kisi bhi phone se login karein.</span>
              </div>
            )}

            {hasDemo && (
              <div className="demo-banner">
                <span>Ye demo data hai taake aap app chala kar dekh sakein. Apni committee banane se pehle demo delete kar dein.</span>
                <button className="btn btn-primary btn-sm" onClick={deleteDemo}>Demo Delete Karein</button>
              </div>
            )}

            <section className="stat-grid" aria-label="Dashboard summary">
              <div className="stat hero-stat">
                <small>Is month jama ho gaya</small>
                <strong>{formatRs(dashboard.collected)}</strong>
                <span className="hint">{formatRs(dashboard.expected)} mein se</span>
                <div className="progress">
                  <i style={{ width: `${dashboard.expected ? Math.min(100, (dashboard.collected / dashboard.expected) * 100) : 0}%` }} />
                </div>
              </div>
              <div className="stat">
                <small>Pending qist</small>
                <strong>{formatRs(dashboard.pendingAmount)}</strong>
                <span className="hint">{dashboard.pendingMembers} member{dashboard.pendingMembers === 1 ? "" : "s"} baaki</span>
              </div>
              <div className="stat">
                <small>Agla payout</small>
                <strong style={{ fontSize: "1.15rem" }}>
                  {dashboard.nextPayout ? dashboard.nextPayout.member.name : "—"}
                </strong>
                <span className="hint">
                  {dashboard.nextPayout
                    ? `${formatRs(payoutAmount(dashboard.nextPayout.committee))} · ${dashboard.nextPayout.committee.name} · ${monthLabel(dashboard.nextPayout.committee.startMonth, dashboard.nextPayout.monthIndex)}`
                    : "Koi active committee nahi"}
                </span>
              </div>
              <div className="stat">
                <small>Total committees</small>
                <strong>{data.committees.length}</strong>
                <span className="hint">
                  {data.committees.reduce((s, c) => s + c.members.length, 0)} members total
                </span>
              </div>
            </section>

            <div className="section-title">
              <h2>Meri Committees</h2>
              <button className="btn btn-soft btn-sm no-print" onClick={() => openModal({ type: "create" })}>+ Nayi banayein</button>
            </div>

            {data.committees.length === 0 ? (
              <div className="empty">
                <h3>Abhi koi committee nahi</h3>
                <p>Apni pehli committee banayein — naam, qist aur members likhein, baari schedule khud ban jayega.</p>
                <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap", marginTop: 18 }}>
                  <button className="btn btn-primary" onClick={() => openModal({ type: "create" })}>+ Committee Banayein</button>
                  <button className="btn btn-ghost" onClick={seedDemo}>Demo dekh lein</button>
                </div>
              </div>
            ) : (
              <div className="committee-grid">
                {data.committees.map((c) => {
                  const idx = currentMonthIndex(c);
                  const active = isActive(c);
                  const collected = active ? collectedInMonth(data, c, idx) : 0;
                  const total = payoutAmount(c);
                  const baari = active ? baariMember(c, idx) : undefined;
                  const pendingCount = active
                    ? c.members.filter((m) => paidAmount(data, c.id, m.id, idx) < c.qist).length
                    : 0;
                  return (
                    <button key={c.id} className="card committee-card" onClick={() => setView({ type: "committee", id: c.id })}>
                      <div className="cc-head">
                        <div>
                          <h3>{c.name} {c.isDemo ? <span className="chip chip-demo">Demo</span> : null}</h3>
                          <p className="cc-meta">
                            {formatRs(c.qist)}/month · {c.members.length} members · Payout {formatRs(total)}
                          </p>
                        </div>
                        {baari ? <span className="chip chip-baari">Baari: {baari.name}</span> : null}
                      </div>
                      {active ? (
                        <>
                          <div className="progress light" style={{ marginTop: 14 }}>
                            <i style={{ width: `${total ? Math.min(100, (collected / total) * 100) : 0}%` }} />
                          </div>
                          <div className="cc-foot">
                            <span>{formatRs(collected)} jama</span>
                            <span className="muted">
                              {pendingCount === 0 ? "Sab ki qist aa gayi ✓" : `${pendingCount} pending`} · Month {idx + 1}/{c.members.length}
                            </span>
                          </div>
                        </>
                      ) : (
                        <div className="cc-foot">
                          <span className="muted">
                            {idx < 0
                              ? `${monthLabel(c.startMonth, 0)} se shuru hogi`
                              : "Committee mukammal ho gayi ✓"}
                          </span>
                          <span>Hisaab dekhein →</span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}

        {view.type === "committee" && committee && (
          <CommitteeDetail
            data={data}
            committee={committee}
            selectedMonth={selectedMonth}
            setSelectedMonth={setSelectedMonth}
            onBack={() => setView({ type: "home" })}
            openModal={openModal}
            onMoveBaari={async (order) => {
              if (!guardWrite()) return;
              await mutate(() => api(`/api/committees/${committee.id}/order`, {
                method: "PUT", body: JSON.stringify({ order }),
              }));
            }}
            onDeleteMember={async (member) => {
              if (!guardWrite()) return;
              await mutate(
                () => api(`/api/members/${member.id}`, { method: "DELETE" }),
                `${member.name} committee se nikal gaya/gayi.`
              );
            }}
            toast={setToast}
          />
        )}
        {view.type === "committee" && !committee && (
          <div className="empty">
            <h3>Committee nahi mili</h3>
            <p>Shayad delete ho gayi hai.</p>
            <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={() => setView({ type: "home" })}>Wapas jayein</button>
          </div>
        )}
      </div>

      {modal?.type === "create" && (
        <CreateCommitteeModal
          onClose={() => setModal(null)}
          onCreate={async (c) => {
            const result = await mutate(
              () => api("/api/committees", {
                method: "POST",
                body: JSON.stringify({
                  name: c.name, qist: c.qist, startMonth: c.startMonth,
                  members: c.members.map((m) => ({ name: m.name, phone: m.phone })),
                }),
              }),
              `"${c.name}" ban gayi. Baari schedule tayyar hai.`
            );
            if (result) {
              setModal(null);
              if (result.id) setView({ type: "committee", id: result.id });
            }
          }}
        />
      )}
      {modal?.type === "editCommittee" && (
        <EditCommitteeModal
          committee={data.committees.find((c) => c.id === modal.id)!}
          onClose={() => setModal(null)}
          onSave={async (patch) => {
            const result = await mutate(
              () => api(`/api/committees/${modal.id}`, {
                method: "PATCH",
                body: JSON.stringify({ name: patch.name, qist: patch.qist, startMonth: patch.startMonth }),
              }),
              "Committee update ho gayi."
            );
            if (result) setModal(null);
          }}
          onDelete={async () => {
            const c = data.committees.find((x) => x.id === modal.id);
            if (!window.confirm(`"${c?.name}" aur is ka saara hisaab delete kar dein? Ye wapas nahi aayega.`)) return;
            const result = await mutate(
              () => api(`/api/committees/${modal.id}`, { method: "DELETE" }),
              "Committee delete ho gayi."
            );
            if (result) {
              setModal(null);
              setView({ type: "home" });
            }
          }}
        />
      )}
      {modal?.type === "member" && (
        <MemberModal
          committee={data.committees.find((c) => c.id === modal.committeeId)!}
          memberId={modal.memberId}
          onClose={() => setModal(null)}
          onSave={async (member) => {
            const result = modal.memberId
              ? await mutate(
                  () => api(`/api/members/${modal.memberId}`, {
                    method: "PATCH",
                    body: JSON.stringify({ name: member.name, phone: member.phone }),
                  }),
                  "Member update ho gaya."
                )
              : await mutate(
                  () => api(`/api/committees/${modal.committeeId}/members`, {
                    method: "POST",
                    body: JSON.stringify({ name: member.name, phone: member.phone }),
                  }),
                  `${member.name} committee mein shamil ho gaya/gayi.`
                );
            if (result) setModal(null);
          }}
        />
      )}
      {modal?.type === "payment" && (
        <PaymentModal
          data={data}
          committee={data.committees.find((c) => c.id === modal.committeeId)!}
          memberId={modal.memberId}
          monthIndex={modal.monthIndex}
          onClose={() => setModal(null)}
          onSave={async (payment) => {
            const member = memberById(data.committees.find((c) => c.id === modal.committeeId)!, modal.memberId);
            const result = await mutate(
              () => api("/api/payments", {
                method: "POST",
                body: JSON.stringify({
                  committeeId: payment.committeeId, memberId: payment.memberId,
                  monthIndex: payment.monthIndex, amount: payment.amount,
                  date: payment.date, note: payment.note || "",
                }),
              }),
              `${member?.name ?? "Member"} ki ${formatRs(payment.amount)} qist likh di gayi.`
            );
            if (result) setModal(null);
          }}
        />
      )}
      {modal?.type === "history" && (
        <HistoryModal
          data={data}
          committee={data.committees.find((c) => c.id === modal.committeeId)!}
          memberId={modal.memberId}
          onClose={() => setModal(null)}
          onDeletePayment={async (paymentId) => {
            if (!guardWrite()) return;
            await mutate(
              () => api(`/api/payments/${paymentId}`, { method: "DELETE" }),
              "Payment entry delete ho gayi."
            );
          }}
        />
      )}
      {modal?.type === "password" && (
        <PasswordModal onClose={() => setModal(null)} toast={setToast} />
      )}

      {toast && <div className="toast" role="status">{toast}</div>}
    </main>
  );
}

function CommitteeDetail({ data, committee, selectedMonth, setSelectedMonth, onBack, openModal, onMoveBaari, onDeleteMember, toast }: {
  data: AppData;
  committee: Committee;
  selectedMonth: number | null;
  setSelectedMonth: (n: number) => void;
  onBack: () => void;
  openModal: (m: Modal) => void;
  onMoveBaari: (order: string[]) => Promise<void>;
  onDeleteMember: (member: Member) => Promise<void>;
  toast: (s: string) => void;
}) {
  const totalMonths = committee.members.length;
  const currentIdx = currentMonthIndex(committee);
  const monthIndex = Math.min(
    Math.max(selectedMonth ?? Math.min(Math.max(currentIdx, 0), Math.max(totalMonths - 1, 0)), 0),
    Math.max(totalMonths - 1, 0)
  );
  const collected = collectedInMonth(data, committee, monthIndex);
  const total = payoutAmount(committee);
  const baari = baariMember(committee, monthIndex);
  const summary = monthlySummaryText(data, committee, monthIndex);
  const pendingMembers = committee.members
    .map((m) => ({ member: m, remaining: committee.qist - paidAmount(data, committee.id, m.id, monthIndex) }))
    .filter((x) => x.remaining > 0);

  const copySummary = async () => {
    try {
      await navigator.clipboard.writeText(summary);
      toast("Monthly summary copy ho gaya. WhatsApp group mein paste kar dein.");
    } catch {
      toast("Copy nahi hua — summary neeche se select karke copy kar lein.");
    }
  };

  const moveBaari = (index: number, dir: -1 | 1) => {
    const order = [...committee.payoutOrder];
    const j = index + dir;
    if (j < 0 || j >= order.length) return;
    [order[index], order[j]] = [order[j], order[index]];
    void onMoveBaari(order);
  };

  const deleteMember = (member: Member) => {
    if (committee.members.length <= 2) {
      toast("Committee mein kam se kam 2 members honay chahiyein.");
      return;
    }
    if (!window.confirm(`${member.name} ko committee se nikal dein? In ki payment entries bhi delete ho jayengi.`)) return;
    void onDeleteMember(member);
  };

  return (
    <>
      <button className="back-link no-print" onClick={onBack}>← Saari committees</button>
      <div className="detail-head">
        <div>
          <h1>{committee.name} {committee.isDemo ? <span className="chip chip-demo">Demo</span> : null}</h1>
          <p className="sub">
            {formatRs(committee.qist)}/month · {committee.members.length} members · Har baari {formatRs(total)} ·
            {" "}{monthLabel(committee.startMonth, 0)} se {monthLabel(committee.startMonth, Math.max(totalMonths - 1, 0))}
          </p>
        </div>
        <div className="toolbar no-print">
          <button className="btn btn-ghost btn-sm" onClick={() => window.print()}>Print</button>
          <button className="btn btn-ghost btn-sm" onClick={() => openModal({ type: "editCommittee", id: committee.id })}>Edit / Delete</button>
          <button className="btn btn-primary btn-sm" onClick={() => openModal({ type: "member", committeeId: committee.id })}>+ Member</button>
        </div>
      </div>

      <section className="stat-grid" aria-label="Committee summary">
        <div className="stat hero-stat">
          <small>{monthLabel(committee.startMonth, monthIndex)} jama</small>
          <strong>{formatRs(collected)}</strong>
          <span className="hint">{formatRs(total)} mein se</span>
          <div className="progress"><i style={{ width: `${total ? Math.min(100, (collected / total) * 100) : 0}%` }} /></div>
        </div>
        <div className="stat">
          <small>Is month ki baari</small>
          <strong style={{ fontSize: "1.15rem" }}>{baari ? baari.name : "—"}</strong>
          <span className="hint">{baari ? `${formatRs(total)} milega` : "Schedule khaali hai"}</span>
        </div>
        <div className="stat">
          <small>Pending</small>
          <strong>{formatRs(pendingMembers.reduce((s, x) => s + x.remaining, 0))}</strong>
          <span className="hint">{pendingMembers.length} member{pendingMembers.length === 1 ? "" : "s"} baaki</span>
        </div>
        <div className="stat">
          <small>Progress</small>
          <strong>Month {Math.min(Math.max(currentIdx + 1, 0), totalMonths)}/{totalMonths}</strong>
          <span className="hint">
            {currentIdx < 0 ? "Abhi shuru nahi hui" : currentIdx >= totalMonths ? "Mukammal ho gayi ✓" : "Chal rahi hai"}
          </span>
        </div>
      </section>

      <section className="panel">
        <h3>Qist ka hisaab</h3>
        <p className="panel-sub">Month chunein, jo qist de de usay paid mark karein. Pending ko WhatsApp reminder bhejein.</p>
        <div className="month-tabs no-print" role="tablist" aria-label="Month chunein">
          {Array.from({ length: totalMonths }, (_, i) => {
            const hasPending = i <= currentIdx && committee.members.some(
              (m) => paidAmount(data, committee.id, m.id, i) < committee.qist
            );
            return (
              <button
                key={i}
                role="tab"
                aria-selected={i === monthIndex}
                className={`month-tab${i === monthIndex ? " active" : ""}`}
                onClick={() => setSelectedMonth(i)}
              >
                {monthShort(committee.startMonth, i)}{i === currentIdx ? " · abhi" : ""}
                {hasPending ? <span className="dot" /> : null}
              </button>
            );
          })}
        </div>

        <div>
          {committee.members.map((member) => {
            const paid = paidAmount(data, committee.id, member.id, monthIndex);
            const remaining = committee.qist - paid;
            const isBaari = baari?.id === member.id;
            return (
              <div className="member-row" key={member.id}>
                <span className="avatar">{initials(member.name)}</span>
                <div className="member-main">
                  <div className="name">
                    {member.name} {isBaari ? <span className="chip chip-baari">Baari</span> : null}
                  </div>
                  <div className="sub">
                    {paid > 0 ? `${formatRs(paid)} mil gaya` : "Abhi kuch nahi mila"}
                    {member.phone ? ` · ${member.phone}` : ""}
                  </div>
                </div>
                <StatusChip committee={committee} paid={paid} />
                <div className="member-actions no-print">
                  {remaining > 0 && (
                    <>
                      <button
                        className="btn btn-primary btn-sm"
                        onClick={() => openModal({ type: "payment", committeeId: committee.id, memberId: member.id, monthIndex })}
                      >
                        Qist Likhein
                      </button>
                      {member.phone.replace(/\D/g, "").length >= 10 ? (
                        <a
                          className="btn btn-wa btn-sm"
                          href={waLink(member.phone, reminderText(committee, member, monthIndex, remaining))}
                          target="_blank" rel="noopener noreferrer"
                        >
                          Reminder
                        </a>
                      ) : (
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => openModal({ type: "member", committeeId: committee.id, memberId: member.id })}
                        >
                          Number Dalein
                        </button>
                      )}
                    </>
                  )}
                  <button
                    className="btn btn-ghost btn-sm"
                    onClick={() => openModal({ type: "history", committeeId: committee.id, memberId: member.id })}
                  >
                    History
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="panel">
        <h3>Monthly summary — WhatsApp group ke liye</h3>
        <p className="panel-sub">{monthLabel(committee.startMonth, monthIndex)} ka hisaab, copy karke group mein bhej dein.</p>
        <div className="summary-box">{summary}</div>
        <div className="toolbar no-print" style={{ marginTop: 14 }}>
          <button className="btn btn-primary btn-sm" onClick={copySummary}>Summary Copy Karein</button>
          <a className="btn btn-wa btn-sm" href={`https://wa.me/?text=${encodeURIComponent(summary)}`} target="_blank" rel="noopener noreferrer">
            WhatsApp par Bhejein
          </a>
          <button className="btn btn-ghost btn-sm" onClick={() => window.print()}>Print Karein</button>
        </div>
      </section>

      <section className="panel">
        <h3>Baari schedule</h3>
        <p className="panel-sub">Har month kis ki baari hai aur kitna milega. Tarteeb badalni ho to teer walay button dabayein.</p>
        <div className="table-scroll">
          <table>
            <thead>
              <tr><th>Month</th><th>Baari kis ki</th><th className="num">Payout</th><th className="num">Jama</th><th className="no-print">Tarteeb</th></tr>
            </thead>
            <tbody>
              {Array.from({ length: totalMonths }, (_, i) => {
                const member = baariMember(committee, i);
                const monthCollected = collectedInMonth(data, committee, i);
                return (
                  <tr key={i} className={i === currentIdx ? "current-month" : i < currentIdx ? "done-month" : ""}>
                    <td><strong>{monthLabel(committee.startMonth, i)}</strong>{i === currentIdx ? " (abhi)" : ""}</td>
                    <td>{member ? member.name : "—"}</td>
                    <td className="num">{formatRs(total)}</td>
                    <td className="num">{i <= currentIdx ? formatRs(monthCollected) : "—"}</td>
                    <td className="no-print">
                      <span style={{ display: "inline-flex", gap: 6 }}>
                        <button className="icon-btn" disabled={i === 0} onClick={() => moveBaari(i, -1)} aria-label="Baari pehle karein">↑</button>
                        <button className="icon-btn" disabled={i === totalMonths - 1} onClick={() => moveBaari(i, 1)} aria-label="Baari baad mein karein">↓</button>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <h3>Poora hisaab ek nazar mein</h3>
        <p className="panel-sub">✓ = qist aa gayi · aadha = partial · — = pending</p>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Member</th>
                {Array.from({ length: totalMonths }, (_, i) => (
                  <th key={i} className="grid-cell">{monthShort(committee.startMonth, i)}</th>
                ))}
                <th className="num">Total diya</th>
              </tr>
            </thead>
            <tbody>
              {committee.members.map((member) => {
                let memberTotal = 0;
                return (
                  <tr key={member.id}>
                    <td><strong>{member.name}</strong></td>
                    {Array.from({ length: totalMonths }, (_, i) => {
                      const paid = paidAmount(data, committee.id, member.id, i);
                      memberTotal += paid;
                      const status = payStatus(committee, paid);
                      return (
                        <td key={i} className={`grid-cell ${status}`} title={`${monthLabel(committee.startMonth, i)}: ${formatRs(paid)}`}>
                          {status === "paid" ? "✓" : status === "partial" ? "◐" : "—"}
                        </td>
                      );
                    })}
                    <td className="num"><strong>{formatRs(memberTotal)}</strong></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel">
        <div className="section-title" style={{ margin: "0 0 6px" }}>
          <h3>Members ({committee.members.length})</h3>
          <button className="btn btn-soft btn-sm no-print" onClick={() => openModal({ type: "member", committeeId: committee.id })}>+ Member Dalein</button>
        </div>
        <p className="panel-sub">Naya member aakhir mein baari lega. Member nikalne se us ki payment entries bhi delete ho jati hain.</p>
        <div>
          {committee.members.map((member) => {
            const baariIdx = committee.payoutOrder.indexOf(member.id);
            const memberTotal = data.payments
              .filter((p) => p.committeeId === committee.id && p.memberId === member.id)
              .reduce((s, p) => s + p.amount, 0);
            return (
              <div className="member-row" key={member.id}>
                <span className="avatar">{initials(member.name)}</span>
                <div className="member-main">
                  <div className="name">{member.name}</div>
                  <div className="sub">
                    {member.phone || "WhatsApp number nahi"} · Baari: {baariIdx >= 0 ? monthLabel(committee.startMonth, baariIdx) : "—"} · Total diya {formatRs(memberTotal)}
                  </div>
                </div>
                <div className="member-actions no-print">
                  <button className="btn btn-ghost btn-sm" onClick={() => openModal({ type: "history", committeeId: committee.id, memberId: member.id })}>History</button>
                  <button className="btn btn-ghost btn-sm" onClick={() => openModal({ type: "member", committeeId: committee.id, memberId: member.id })}>Edit</button>
                  <button className="btn btn-danger-soft btn-sm" onClick={() => deleteMember(member)}>Nikalein</button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}

function CreateCommitteeModal({ onClose, onCreate }: { onClose: () => void; onCreate: (c: Committee) => void }) {
  const [name, setName] = useState("");
  const [qist, setQist] = useState("10000");
  const [startMonth, setStartMonth] = useState(thisMonthKey());
  const [count, setCount] = useState("10");
  const [namesText, setNamesText] = useState("");
  const [error, setError] = useState("");

  const submit = () => {
    const qistNum = Number(qist);
    const countNum = Number(count);
    if (!name.trim()) { setError("Committee ka naam likhein, maslan Mohalla Committee."); return; }
    if (!qistNum || qistNum <= 0) { setError("Monthly qist sahi likhein, maslan 10000."); return; }
    if (!startMonth) { setError("Shuru ka month chunein."); return; }
    const lines = namesText.split("\n").map((l) => l.trim()).filter(Boolean);
    const total = Math.max(lines.length, Number.isFinite(countNum) ? countNum : 0);
    if (total < 2) { setError("Kam se kam 2 members honay chahiyein."); return; }
    if (total > 100) { setError("Members 100 se zyada nahi ho sakte."); return; }
    const members: Member[] = Array.from({ length: total }, (_, i) => {
      const line = lines[i] ?? "";
      const [memberName, phone] = line.split(",").map((s) => s.trim());
      return { id: uid(), name: memberName || `Member ${i + 1}`, phone: phone || "" };
    });
    onCreate({
      id: uid(),
      name: name.trim(),
      qist: qistNum,
      startMonth,
      members,
      payoutOrder: members.map((m) => m.id),
      createdAt: todayKey(),
    });
  };

  const qistNum = Number(qist) || 0;
  const countNum = Math.max(Number(count) || 0, namesText.split("\n").filter((l) => l.trim()).length);

  return (
    <ModalShell title="Nayi Committee Banayein" sub="Baari schedule app khud bana degi — jis tarteeb mein naam likhein ge, usi tarteeb mein baari hogi." onClose={onClose}>
      <div className="field">
        <label htmlFor="c-name">Committee ka naam</label>
        <input id="c-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Maslan: Mohalla Committee" />
      </div>
      <div className="form-row cols-3">
        <div className="field">
          <label htmlFor="c-qist">Monthly qist (Rs)</label>
          <input id="c-qist" className="input" type="number" min="1" inputMode="numeric" value={qist} onChange={(e) => setQist(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="c-count">Members kitne</label>
          <input id="c-count" className="input" type="number" min="2" max="100" inputMode="numeric" value={count} onChange={(e) => setCount(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="c-start">Shuru ka month</label>
          <input id="c-start" className="input" type="month" value={startMonth} onChange={(e) => setStartMonth(e.target.value)} />
        </div>
      </div>
      <div className="field">
        <label htmlFor="c-names">Members ke naam (ek line mein ek)</label>
        <textarea
          id="c-names" className="input" value={namesText} onChange={(e) => setNamesText(e.target.value)}
          placeholder={"Fatima Baji, 0300-1234567\nAyesha Khan, 0321-7654321\nMaryam Bibi"}
        />
        <p className="hint">WhatsApp number naam ke baad comma laga kar likh sakte hain (reminder ke liye). Naam kam likhe to baaki Member 1, Member 2 ban jayenge — baad mein edit kar lein.</p>
      </div>
      {qistNum > 0 && countNum >= 2 && (
        <div className="summary-box" style={{ marginBottom: 14 }}>
          Har baari par {formatRs(qistNum * countNum)} milega ({formatRs(qistNum)} x {countNum} members) · Committee {countNum} month chalegi
        </div>
      )}
      {error && <p style={{ color: "var(--red)", fontWeight: 700, marginBottom: 10 }}>{error}</p>}
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" onClick={submit}>Committee Banayein</button>
      </div>
    </ModalShell>
  );
}

function EditCommitteeModal({ committee, onClose, onSave, onDelete }: {
  committee: Committee;
  onClose: () => void;
  onSave: (patch: Partial<Committee>) => void;
  onDelete: () => void;
}) {
  const [name, setName] = useState(committee.name);
  const [qist, setQist] = useState(String(committee.qist));
  const [startMonth, setStartMonth] = useState(committee.startMonth);
  const [error, setError] = useState("");

  const submit = () => {
    const qistNum = Number(qist);
    if (!name.trim()) { setError("Naam khaali nahi ho sakta."); return; }
    if (!qistNum || qistNum <= 0) { setError("Qist sahi likhein."); return; }
    if (!startMonth) { setError("Shuru ka month chunein."); return; }
    onSave({ name: name.trim(), qist: qistNum, startMonth });
  };

  return (
    <ModalShell title="Committee Edit Karein" sub="Qist ya start month badalne se hisaab naye hisaab se dikhega." onClose={onClose}>
      <div className="field">
        <label htmlFor="e-name">Committee ka naam</label>
        <input id="e-name" className="input" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="form-row cols-2">
        <div className="field">
          <label htmlFor="e-qist">Monthly qist (Rs)</label>
          <input id="e-qist" className="input" type="number" min="1" inputMode="numeric" value={qist} onChange={(e) => setQist(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="e-start">Shuru ka month</label>
          <input id="e-start" className="input" type="month" value={startMonth} onChange={(e) => setStartMonth(e.target.value)} />
        </div>
      </div>
      {error && <p style={{ color: "var(--red)", fontWeight: 700, marginBottom: 10 }}>{error}</p>}
      <div className="modal-actions">
        <button className="btn btn-danger-soft" onClick={onDelete}>Delete</button>
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" onClick={submit}>Save Karein</button>
      </div>
    </ModalShell>
  );
}

function MemberModal({ committee, memberId, onClose, onSave }: {
  committee: Committee;
  memberId?: string;
  onClose: () => void;
  onSave: (member: Member) => void;
}) {
  const existing = memberId ? memberById(committee, memberId) : undefined;
  const [name, setName] = useState(existing?.name ?? "");
  const [phone, setPhone] = useState(existing?.phone ?? "");
  const [error, setError] = useState("");

  const submit = () => {
    if (!name.trim()) { setError("Member ka naam likhein."); return; }
    onSave({ id: existing?.id ?? uid(), name: name.trim(), phone: phone.trim() });
  };

  return (
    <ModalShell
      title={existing ? "Member Edit Karein" : "Naya Member Dalein"}
      sub={existing ? committee.name : "Naya member baari schedule ke aakhir mein aayega."}
      onClose={onClose}
    >
      <div className="field">
        <label htmlFor="m-name">Naam</label>
        <input id="m-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Maslan: Fatima Baji" />
      </div>
      <div className="field">
        <label htmlFor="m-phone">WhatsApp number</label>
        <input id="m-phone" className="input" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0300-1234567" />
        <p className="hint">Reminder bhejne ke liye chahiye. Abhi nahi hai to khaali chhor dein, baad mein daal lein.</p>
      </div>
      {error && <p style={{ color: "var(--red)", fontWeight: 700, marginBottom: 10 }}>{error}</p>}
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" onClick={submit}>{existing ? "Save Karein" : "Member Dalein"}</button>
      </div>
    </ModalShell>
  );
}

function PaymentModal({ data, committee, memberId, monthIndex, onClose, onSave }: {
  data: AppData;
  committee: Committee;
  memberId: string;
  monthIndex: number;
  onClose: () => void;
  onSave: (payment: Payment) => void;
}) {
  const member = memberById(committee, memberId);
  const alreadyPaid = paidAmount(data, committee.id, memberId, monthIndex);
  const remaining = Math.max(committee.qist - alreadyPaid, 0);
  const [amount, setAmount] = useState(String(remaining || committee.qist));
  const [date, setDate] = useState(todayKey());
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const submit = () => {
    const amountNum = Number(amount);
    if (!amountNum || amountNum <= 0) { setError("Amount sahi likhein."); return; }
    if (!date) { setError("Date chunein."); return; }
    onSave({
      id: uid(),
      committeeId: committee.id,
      memberId,
      monthIndex,
      amount: amountNum,
      date,
      note: note.trim() || undefined,
    });
  };

  return (
    <ModalShell
      title="Qist Likhein"
      sub={`${member?.name ?? "Member"} · ${committee.name} · ${monthLabel(committee.startMonth, monthIndex)}${alreadyPaid > 0 ? ` · ${formatRs(alreadyPaid)} pehle mil chuka` : ""}`}
      onClose={onClose}
    >
      <div className="field">
        <label htmlFor="p-amount">Kitni qist mili (Rs)</label>
        <input id="p-amount" className="input" type="number" min="1" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <p className="hint">
          Poori qist {formatRs(committee.qist)} hai{remaining > 0 && remaining < committee.qist ? `, baaki ${formatRs(remaining)}` : ""}.
          Aadhi mili ho to utni hi likhein — baaki pending dikhega.
        </p>
      </div>
      <div className="form-row cols-2">
        <div className="field">
          <label htmlFor="p-date">Date</label>
          <input id="p-date" className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="p-note">Note (marzi)</label>
          <input id="p-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Maslan: Easypaisa se aayi" />
        </div>
      </div>
      {error && <p style={{ color: "var(--red)", fontWeight: 700, marginBottom: 10 }}>{error}</p>}
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" onClick={submit}>Qist Save Karein</button>
      </div>
    </ModalShell>
  );
}

function HistoryModal({ data, committee, memberId, onClose, onDeletePayment }: {
  data: AppData;
  committee: Committee;
  memberId: string;
  onClose: () => void;
  onDeletePayment: (paymentId: string) => void;
}) {
  const member = memberById(committee, memberId);
  const payments = data.payments
    .filter((p) => p.committeeId === committee.id && p.memberId === memberId)
    .sort((a, b) => a.monthIndex - b.monthIndex || a.date.localeCompare(b.date));
  const totalPaid = payments.reduce((s, p) => s + p.amount, 0);
  const baariIdx = committee.payoutOrder.indexOf(memberId);
  const currentIdx = currentMonthIndex(committee);

  return (
    <ModalShell
      title={`${member?.name ?? "Member"} — Hisaab`}
      sub={`${committee.name} · Baari: ${baariIdx >= 0 ? monthLabel(committee.startMonth, baariIdx) : "—"} (${formatRs(payoutAmount(committee))}) · Total diya: ${formatRs(totalPaid)}`}
      onClose={onClose}
    >
      {payments.length === 0 ? (
        <p style={{ color: "var(--muted)", fontWeight: 600 }}>Abhi tak koi qist nahi likhi gayi.</p>
      ) : (
        <div className="table-scroll">
          <table>
            <thead><tr><th>Month</th><th>Date</th><th className="num">Amount</th><th></th></tr></thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{monthLabel(committee.startMonth, p.monthIndex)}</strong>
                    {p.note ? <div style={{ color: "var(--muted)", fontSize: "0.82rem" }}>{p.note}</div> : null}
                  </td>
                  <td>{prettyDate(p.date)}</td>
                  <td className="num">{formatRs(p.amount)}</td>
                  <td>
                    <button
                      className="icon-btn danger" aria-label="Entry delete karein"
                      onClick={() => { if (window.confirm("Ye payment entry delete kar dein?")) onDeletePayment(p.id); }}
                    >✕</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div style={{ marginTop: 16, display: "grid", gap: 8 }}>
        {Array.from({ length: committee.members.length }, (_, i) => {
          if (i > currentIdx) return null;
          const paid = paidAmount(data, committee.id, memberId, i);
          if (paid >= committee.qist) return null;
          return (
            <p key={i} style={{ fontWeight: 700, color: "var(--red)" }}>
              {monthLabel(committee.startMonth, i)}: {formatRs(committee.qist - paid)} baaki
            </p>
          );
        })}
      </div>
      <div className="modal-actions">
        <button className="btn btn-primary" onClick={onClose}>Band Karein</button>
      </div>
    </ModalShell>
  );
}

function AuthScreen({ onDone }: { onDone: (body: { user: UserInfo; data: AppData }) => void }) {
  const [mode, setMode] = useState<"login" | "signup">("signup");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [wantDemo, setWantDemo] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError("");
    if (mode === "signup" && name.trim().length < 2) { setError("Apna naam likhein."); return; }
    if (phone.replace(/\D/g, "").length < 10) { setError("Sahi mobile number likhein, maslan 0300-1234567."); return; }
    if (password.length < 6) { setError("Password kam se kam 6 harf/number ka rakhein."); return; }
    setBusy(true);
    try {
      const body = mode === "signup"
        ? await api("/api/auth/signup", {
            method: "POST",
            body: JSON.stringify({ name: name.trim(), phone, password, demo: wantDemo }),
          })
        : await api("/api/auth/login", {
            method: "POST",
            body: JSON.stringify({ phone, password }),
          });
      onDone(body);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kuch masla ho gaya. Dobara try karein.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="app-shell">
      <div className="wrap">
        <div className="auth-card card">
          <h1>{mode === "signup" ? "14 din FREE account banayein" : "Wapas khush aamdeed!"}</h1>
          <p className="sub">
            {mode === "signup"
              ? "Mobile number aur password — bas. Hisaab cloud mein safe rahega, kisi bhi phone se login karein. Demo committee tayyar milegi."
              : "Apna mobile number aur password likhein, hisaab wahi milega jahan chhora tha."}
          </p>
          <div className="auth-tabs" role="tablist" aria-label="Login ya account">
            <button role="tab" aria-selected={mode === "signup"}
              className={`month-tab${mode === "signup" ? " active" : ""}`}
              onClick={() => { setMode("signup"); setError(""); }}>
              Naya Account
            </button>
            <button role="tab" aria-selected={mode === "login"}
              className={`month-tab${mode === "login" ? " active" : ""}`}
              onClick={() => { setMode("login"); setError(""); }}>
              Login
            </button>
          </div>
          {mode === "signup" && (
            <div className="field">
              <label htmlFor="a-name">Aap ka naam</label>
              <input id="a-name" className="input" value={name} autoComplete="name"
                onChange={(e) => setName(e.target.value)} placeholder="Maslan: Fatima Baji" />
            </div>
          )}
          <div className="field">
            <label htmlFor="a-phone">Mobile number</label>
            <input id="a-phone" className="input" type="tel" inputMode="tel" autoComplete="tel"
              value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0300-1234567" />
          </div>
          <div className="field">
            <label htmlFor="a-password">Password</label>
            <input id="a-password" className="input" type="password"
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              value={password} onChange={(e) => setPassword(e.target.value)}
              placeholder="Kam se kam 6 harf/number"
              onKeyDown={(e) => { if (e.key === "Enter") void submit(); }} />
            <p className="hint">Password yaad rakhein — yehi aap ke hisaab ki chaabi hai. Humain bhi nazar nahi aata.</p>
          </div>
          {mode === "signup" && (
            <label className="check-row">
              <input type="checkbox" checked={wantDemo} onChange={(e) => setWantDemo(e.target.checked)} />
              <span>Demo committee bhi bana dein taake pehle chala kar dekh sakoon (baad mein delete ho jati hai)</span>
            </label>
          )}
          {error && <p className="auth-error">{error}</p>}
          <button className="btn btn-primary btn-block" disabled={busy} onClick={submit}>
            {busy ? "Ek second…" : mode === "signup" ? "Account Banayein — 14 din FREE" : "Login Karein"}
          </button>
          <p className="hint" style={{ marginTop: 14, textAlign: "center" }}>
            Password bhool gaye ya madad chahiye?{" "}
            <a href={waLink("0335-9635567", "Assalam o Alaikum! CommitteeYaar mein madad chahiye.")} target="_blank" rel="noopener noreferrer" style={{ fontWeight: 800, color: "var(--green-800)" }}>
              WhatsApp 0335-9635567
            </a>
          </p>
          <p className="hint" style={{ marginTop: 6, textAlign: "center" }}>
            14 din FREE · Phir Rs. 499/month · Paisa app mein jama nahi hota, ye sirf hisaab ka tool hai.
          </p>
        </div>
      </div>
    </main>
  );
}

function PasswordModal({ onClose, toast }: { onClose: () => void; toast: (s: string) => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError("");
    if (next.length < 6) { setError("Naya password kam se kam 6 harf/number ka rakhein."); return; }
    setBusy(true);
    try {
      await api("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword: current, newPassword: next }),
      });
      toast("Password badal gaya.");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Password nahi badla. Dobara try karein.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell title="Password Badlein" sub="Purana password likh kar naya password rakhein." onClose={onClose}>
      <div className="field">
        <label htmlFor="pw-current">Purana password</label>
        <input id="pw-current" className="input" type="password" autoComplete="current-password"
          value={current} onChange={(e) => setCurrent(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="pw-next">Naya password</label>
        <input id="pw-next" className="input" type="password" autoComplete="new-password"
          value={next} onChange={(e) => setNext(e.target.value)} placeholder="Kam se kam 6 harf/number" />
      </div>
      {error && <p className="auth-error">{error}</p>}
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button className="btn btn-primary" disabled={busy} onClick={submit}>
          {busy ? "Ek second…" : "Password Badlein"}
        </button>
      </div>
    </ModalShell>
  );
}
