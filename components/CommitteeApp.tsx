"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AppData, Committee, Member, Payment,
  baariMember, collectedInMonth, currentMonthIndex, formatRs, isActive,
  isValidAppData, loadData, memberById, monthLabel, monthShort,
  monthlySummaryText, paidAmount, payStatus, payoutAmount, prettyDate,
  reminderText, saveData, seedData, thisMonthKey, todayKey, uid, waLink,
} from "@/lib/committee";

type View = { type: "home" } | { type: "committee"; id: string };
type Modal =
  | { type: "create" }
  | { type: "editCommittee"; id: string }
  | { type: "member"; committeeId: string; memberId?: string }
  | { type: "payment"; committeeId: string; memberId: string; monthIndex: number }
  | { type: "history"; committeeId: string; memberId: string }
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
  const [data, setData] = useState<AppData | null>(null);
  const [view, setView] = useState<View>({ type: "home" });
  const [modal, setModal] = useState<Modal>(null);
  const [toast, setToast] = useState("");
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => { setData(loadData()); }, []);
  useEffect(() => { if (data) saveData(data); }, [data]);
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

  if (!data || !dashboard) {
    return (
      <main className="app-shell"><div className="wrap">
        <div className="empty"><h3>CommitteeYaar load ho raha hai…</h3><p>Ek second, hisaab khul raha hai.</p></div>
      </div></main>
    );
  }

  const update = (fn: (d: AppData) => AppData) => setData((d) => (d ? fn(d) : d));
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
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (!isValidAppData(parsed)) { setToast("Ye file CommitteeYaar backup nahi lagti."); return; }
      if (!window.confirm("Backup load karne se maujooda hisaab is file walay hisaab se badal jayega. Theek hai?")) return;
      setData({ version: 1, committees: parsed.committees, payments: parsed.payments });
      setView({ type: "home" });
      setToast("Backup load ho gaya. Hisaab wapas aa gaya.");
    } catch {
      setToast("File parhi nahi gayi. Sahi backup file select karein.");
    }
  };

  const deleteDemo = () => {
    if (!window.confirm("Demo committees delete kar dein? Aap ki apni banayi committees nahi urengi.")) return;
    update((d) => {
      const demoIds = new Set(d.committees.filter((c) => c.isDemo).map((c) => c.id));
      return {
        ...d,
        committees: d.committees.filter((c) => !c.isDemo),
        payments: d.payments.filter((p) => !demoIds.has(p.committeeId)),
      };
    });
    setView({ type: "home" });
    setToast("Demo data delete ho gaya. Ab apni committee banayein.");
  };

  const resetDemo = () => {
    if (!window.confirm("Poora hisaab reset karke demo data wapas layein? Maujooda data ur jayega.")) return;
    setData(seedData());
    setView({ type: "home" });
    setToast("Demo data wapas aa gaya.");
  };

  return (
    <main className="app-shell">
      <div className="wrap">
        {view.type === "home" && (
          <>
            <div className="app-top">
              <div>
                <h1>Assalam o Alaikum!</h1>
                <p className="sub">Aap ki committees ka hisaab — {monthLabel(thisMonthKey(), 0)}</p>
              </div>
              <div className="toolbar no-print">
                <button className="btn btn-ghost btn-sm" onClick={exportBackup}>Backup Download</button>
                <button className="btn btn-ghost btn-sm" onClick={() => importRef.current?.click()}>Backup Load</button>
                <input
                  ref={importRef} type="file" accept="application/json,.json" hidden
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) void importBackup(f); e.target.value = ""; }}
                />
                <button className="btn btn-primary" onClick={() => setModal({ type: "create" })}>+ Nayi Committee</button>
              </div>
            </div>

            {hasDemo && (
              <div className="demo-banner">
                <span>Ye demo data hai taake aap app chala kar dekh sakein. Apni committee banane se pehle demo delete kar dein.</span>
                <span style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button className="btn btn-ghost btn-sm" onClick={resetDemo}>Demo Reset</button>
                  <button className="btn btn-primary btn-sm" onClick={deleteDemo}>Demo Delete Karein</button>
                </span>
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
              <button className="btn btn-soft btn-sm no-print" onClick={() => setModal({ type: "create" })}>+ Nayi banayein</button>
            </div>

            {data.committees.length === 0 ? (
              <div className="empty">
                <h3>Abhi koi committee nahi</h3>
                <p>Apni pehli committee banayein — naam, qist aur members likhein, baari schedule khud ban jayega.</p>
                <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap", marginTop: 18 }}>
                  <button className="btn btn-primary" onClick={() => setModal({ type: "create" })}>+ Committee Banayein</button>
                  <button className="btn btn-ghost" onClick={() => { setData(seedData()); setToast("Demo committee load ho gayi."); }}>Demo dekh lein</button>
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
            openModal={setModal}
            update={update}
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
          onCreate={(c) => {
            update((d) => ({ ...d, committees: [c, ...d.committees] }));
            setModal(null);
            setView({ type: "committee", id: c.id });
            setToast(`"${c.name}" ban gayi. Baari schedule tayyar hai.`);
          }}
        />
      )}
      {modal?.type === "editCommittee" && (
        <EditCommitteeModal
          committee={data.committees.find((c) => c.id === modal.id)!}
          onClose={() => setModal(null)}
          onSave={(patch) => {
            update((d) => ({
              ...d,
              committees: d.committees.map((c) => (c.id === modal.id ? { ...c, ...patch, isDemo: false } : c)),
            }));
            setModal(null);
            setToast("Committee update ho gayi.");
          }}
          onDelete={() => {
            const c = data.committees.find((x) => x.id === modal.id);
            if (!window.confirm(`"${c?.name}" aur is ka saara hisaab delete kar dein? Ye wapas nahi aayega.`)) return;
            update((d) => ({
              ...d,
              committees: d.committees.filter((x) => x.id !== modal.id),
              payments: d.payments.filter((p) => p.committeeId !== modal.id),
            }));
            setModal(null);
            setView({ type: "home" });
            setToast("Committee delete ho gayi.");
          }}
        />
      )}
      {modal?.type === "member" && (
        <MemberModal
          committee={data.committees.find((c) => c.id === modal.committeeId)!}
          memberId={modal.memberId}
          onClose={() => setModal(null)}
          onSave={(member) => {
            update((d) => ({
              ...d,
              committees: d.committees.map((c) => {
                if (c.id !== modal.committeeId) return c;
                const exists = c.members.some((m) => m.id === member.id);
                return {
                  ...c,
                  isDemo: false,
                  members: exists ? c.members.map((m) => (m.id === member.id ? member : m)) : [...c.members, member],
                  payoutOrder: exists ? c.payoutOrder : [...c.payoutOrder, member.id],
                };
              }),
            }));
            setModal(null);
            setToast(modal.memberId ? "Member update ho gaya." : `${member.name} committee mein shamil ho gaya/gayi.`);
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
          onSave={(payment) => {
            update((d) => ({ ...d, payments: [...d.payments, payment] }));
            setModal(null);
            const member = memberById(data.committees.find((c) => c.id === modal.committeeId)!, modal.memberId);
            setToast(`${member?.name ?? "Member"} ki ${formatRs(payment.amount)} qist likh di gayi.`);
          }}
        />
      )}
      {modal?.type === "history" && (
        <HistoryModal
          data={data}
          committee={data.committees.find((c) => c.id === modal.committeeId)!}
          memberId={modal.memberId}
          onClose={() => setModal(null)}
          onDeletePayment={(paymentId) => {
            update((d) => ({ ...d, payments: d.payments.filter((p) => p.id !== paymentId) }));
            setToast("Payment entry delete ho gayi.");
          }}
        />
      )}

      {toast && <div className="toast" role="status">{toast}</div>}
    </main>
  );
}

function CommitteeDetail({ data, committee, selectedMonth, setSelectedMonth, onBack, openModal, update, toast }: {
  data: AppData;
  committee: Committee;
  selectedMonth: number | null;
  setSelectedMonth: (n: number) => void;
  onBack: () => void;
  openModal: (m: Modal) => void;
  update: (fn: (d: AppData) => AppData) => void;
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
    update((d) => ({
      ...d,
      committees: d.committees.map((c) => (c.id === committee.id ? { ...c, payoutOrder: order, isDemo: false } : c)),
    }));
  };

  const deleteMember = (member: Member) => {
    if (committee.members.length <= 2) {
      toast("Committee mein kam se kam 2 members honay chahiyein.");
      return;
    }
    if (!window.confirm(`${member.name} ko committee se nikal dein? In ki payment entries bhi delete ho jayengi.`)) return;
    update((d) => ({
      ...d,
      committees: d.committees.map((c) =>
        c.id === committee.id
          ? { ...c, isDemo: false, members: c.members.filter((m) => m.id !== member.id), payoutOrder: c.payoutOrder.filter((id) => id !== member.id) }
          : c
      ),
      payments: d.payments.filter((p) => !(p.committeeId === committee.id && p.memberId === member.id)),
    }));
    toast(`${member.name} committee se nikal gaya/gayi.`);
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
