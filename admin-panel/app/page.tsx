"use client";
import { useCallback, useEffect, useState } from "react";

type Row = Record<string, any>;
const fmtRs = (n: unknown) => "Rs. " + Number(n || 0).toLocaleString("en-PK");
const date = (v: unknown) => (v ? new Date(String(v)).toLocaleDateString("en-GB") : "—");
const wa = (phone: string, text?: string) =>
  "https://wa.me/" + String(phone || "").replace(/[^\d]/g, "").replace(/^0/, "92") +
  (text ? `?text=${encodeURIComponent(text)}` : "");

function statusOf(u: Row): { label: string; cls: string } {
  if (u.blocked) return { label: "Blocked", cls: "chip-blocked" };
  const now = Date.now();
  if (u.subscription_ends_at && new Date(u.subscription_ends_at).getTime() > now)
    return { label: "Paid", cls: "chip-paid" };
  if (new Date(u.trial_ends_at).getTime() > now) return { label: "Trial", cls: "chip-trial" };
  return { label: "Expired", cls: "chip-expired" };
}

async function api(path: string, opts?: RequestInit) {
  const res = await fetch(path, { headers: { "Content-Type": "application/json" }, ...opts });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Request fail ho gayi.");
  return data;
}

export default function AdminPage() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [configured, setConfigured] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [tab, setTab] = useState("dashboard");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [overview, setOverview] = useState<Row | null>(null);
  const [users, setUsers] = useState<Row[]>([]);
  const [query, setQuery] = useState("");
  const [detail, setDetail] = useState<Row | null>(null);
  const [logs, setLogs] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api("/api/me")
      .then((d) => {
        setAuthed(Boolean(d.admin));
        setConfigured(d.configured !== false);
        setNeedsSetup(Boolean(d.needsSetup));
      })
      .catch(() => setAuthed(false));
  }, []);

  const loadUsers = useCallback(async (q: string) => {
    const d = await api("/api/users?q=" + encodeURIComponent(q));
    setUsers(d.users);
  }, []);

  const refresh = useCallback(async () => {
    setError("");
    try {
      if (tab === "dashboard") setOverview(await api("/api/overview"));
      if (tab === "users") await loadUsers(query);
      if (tab === "audit") setLogs((await api("/api/audit")).logs);
    } catch (e: any) { setError(e.message); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  useEffect(() => { if (authed) void refresh(); }, [authed, refresh]);

  async function act(id: string, action: string, label: string) {
    if (busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await api(`/api/users/${id}`, { method: "PATCH", body: JSON.stringify({ action }) });
      setNotice(`Ho gaya: ${label}`);
      await refresh();
      if (detail?.user?.id === id) setDetail(await api(`/api/users/${id}`));
      if (tab === "users") await loadUsers(query);
    } catch (e: any) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function deleteUser(u: Row) {
    if (!confirm(`"${u.name}" (${u.phone}) hamesha ke liye delete karein? Committees/members/payments sab delete ho jayega.`)) return;
    if (!confirm("Pakka delete? Yeh wapas nahi aayega.")) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await api(`/api/users/${u.id}`, { method: "DELETE", body: JSON.stringify({ confirm: true }) });
      setDetail(null);
      setNotice("Organizer delete ho gaya.");
      await refresh();
      if (tab === "users") await loadUsers(query);
    } catch (e: any) { setError(e.message); }
    finally { setBusy(false); }
  }

  async function openDetail(id: string) {
    setError("");
    try { setDetail(await api(`/api/users/${id}`)); }
    catch (e: any) { setError(e.message); }
  }

  if (authed === null) return <main className="wrap"><p className="muted">Loading…</p></main>;
  if (!authed)
    return (
      <Login
        configured={configured}
        needsSetup={needsSetup}
        onDone={() => { setNeedsSetup(false); setAuthed(true); }}
      />
    );

  const stats: [string, unknown][] = overview ? [
    ["Total Organizers", overview.total_organizers],
    ["Paid (Rs.499)", overview.paid],
    ["Active Trial", overview.active_trial],
    ["Expired", overview.expired],
    ["Blocked", overview.blocked],
    ["Committees (asli)", overview.real_committees],
    ["Committees (demo samet)", overview.total_committees],
    ["Signups 7 din", overview.signups_week],
    ["Monthly Income andaza", fmtRs(Number(overview.paid || 0) * 499)],
  ] : [];

  const userActions = (u: Row) => (
    <span className="actions">
      <button className="btn btn-sm" disabled={busy}
        onClick={() => act(u.id, "renew30", `${u.name} +30 din renew`)}>
        +30 din Renew
      </button>
      <button className="btn btn-ghost btn-sm" disabled={busy}
        onClick={() => act(u.id, "trial7", `${u.name} +7 din trial`)}>
        +7 din
      </button>
      {u.blocked ? (
        <button className="btn btn-ghost btn-sm" disabled={busy}
          onClick={() => act(u.id, "unblock", `${u.name} unblock`)}>Unblock</button>
      ) : (
        <button className="btn btn-ghost btn-sm" disabled={busy}
          onClick={() => { if (confirm(`${u.name} ko block karein? Woh login nahi kar sakega.`)) void act(u.id, "block", `${u.name} blocked`); }}>
          Block
        </button>
      )}
      <a className="btn btn-wa btn-sm" target="_blank" rel="noopener noreferrer"
        href={wa(u.phone, `Assalam o Alaikum ${u.name}! CommitteeYaar ki taraf se message hai.`)}>
        WhatsApp
      </a>
      <button className="btn btn-danger btn-sm" disabled={busy} onClick={() => deleteUser(u)}>
        Delete
      </button>
    </span>
  );

  return (
    <main className="wrap">
      <div className="hero">
        <h1>Committee<span>Yaar</span> Admin Panel</h1>
        <p>Sirf Hamad ke liye — organizers, trials, renewals (Rs. 499/month), block/delete.</p>
      </div>
      <div className="tabs">
        {[["dashboard", "Dashboard"], ["users", "Organizers"], ["audit", "Audit Log"], ["password", "Password Badlein"]].map(([key, label]) => (
          <button key={key} className={"tab" + (tab === key ? " active" : "")}
            onClick={() => { setTab(key); setDetail(null); }}>
            {label}
          </button>
        ))}
        <button className="tab" onClick={async () => {
          await api("/api/logout", { method: "POST" }).catch(() => null);
          setAuthed(false);
        }}>Logout</button>
      </div>
      {error && <div className="error">{error}</div>}
      {notice && <div className="ok">{notice}</div>}

      {tab === "dashboard" && overview && (
        <>
          <div className="grid stats">
            {stats.map(([label, value]) => (
              <div className="card stat" key={label}><span>{label}</span><b>{String(value)}</b></div>
            ))}
          </div>
          <div className="card" style={{ marginTop: 14 }}>
            <h3>3 din mein khatam honay walay (renewal reminder bhejein)</h3>
            {overview.expiring?.length ? (
              <div className="table-scroll">
                <table>
                  <thead><tr><th>Organizer</th><th>Phone</th><th>Status</th><th>Khatam</th><th>Action</th></tr></thead>
                  <tbody>
                    {overview.expiring.map((u: Row) => {
                      const st = statusOf(u);
                      return (
                        <tr key={u.id}>
                          <td><strong>{u.name}</strong></td>
                          <td>{u.phone}</td>
                          <td><span className={`chip ${st.cls}`}>{st.label}</span></td>
                          <td>{date(u.access_ends_at)}</td>
                          <td>
                            <span className="actions">
                              <a className="btn btn-wa btn-sm" target="_blank" rel="noopener noreferrer"
                                href={wa(u.phone, `Assalam o Alaikum ${u.name}! Aap ka CommitteeYaar ${st.label === "Trial" ? "free trial" : "package"} ${date(u.access_ends_at)} ko khatam ho raha hai. Renew ke liye Rs. 499 Easypaisa/JazzCash par bhej kar screenshot yahin bhej dein, 30 din barh jayega. Shukriya!`)}>
                                Reminder
                              </a>
                              <button className="btn btn-sm" disabled={busy}
                                onClick={() => act(u.id, "renew30", `${u.name} +30 din renew`)}>
                                +30 din Renew
                              </button>
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : <p className="muted">Agla 3 din mein koi trial/package khatam nahi ho raha.</p>}
          </div>
        </>
      )}

      {tab === "users" && (
        <div className="card">
          <h3>Organizers</h3>
          <form className="search-row" onSubmit={(e) => { e.preventDefault(); void loadUsers(query).catch((err) => setError(err.message)); }}>
            <input className="input" value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder="Naam ya mobile number se search karein…" />
            <button className="btn" type="submit">Search</button>
          </form>
          {users.length === 0 ? (
            <p className="muted">Koi organizer nahi mila. Pehla signup aane par yahan dikhega.</p>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr><th>Organizer</th><th>Status</th><th>Committees</th><th>Trial Khatam</th><th>Package Khatam</th><th>Signup</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {users.map((u) => {
                    const st = statusOf(u);
                    return (
                      <tr key={u.id}>
                        <td>
                          <button onClick={() => openDetail(u.id)}
                            style={{ background: "none", border: "none", fontWeight: 800, color: "var(--green-800)", padding: 0 }}>
                            {u.name}
                          </button>
                          <div className="muted">{u.phone}</div>
                        </td>
                        <td><span className={`chip ${st.cls}`}>{st.label}</span></td>
                        <td>{u.committees} ({u.members} members)</td>
                        <td>{date(u.trial_ends_at)}</td>
                        <td>{date(u.subscription_ends_at)}</td>
                        <td>{date(u.created_at)}</td>
                        <td>{userActions(u)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {detail && (
            <div className="detail card">
              <h3>{detail.user.name} — {detail.user.phone}</h3>
              <p className="muted" style={{ marginBottom: 12 }}>
                Status: {statusOf(detail.user).label} · Trial khatam: {date(detail.user.trial_ends_at)} ·
                Package khatam: {date(detail.user.subscription_ends_at)} · Signup: {date(detail.user.created_at)}
              </p>
              <div style={{ marginBottom: 14 }}>{userActions(detail.user)}</div>
              {detail.committees.length === 0 ? (
                <p className="muted">Abhi koi committee nahi banayi.</p>
              ) : (
                <div className="table-scroll">
                  <table>
                    <thead><tr><th>Committee</th><th>Qist</th><th>Members</th><th>Start</th><th>Total Jama</th></tr></thead>
                    <tbody>
                      {detail.committees.map((c: Row) => (
                        <tr key={c.id}>
                          <td><strong>{c.name}</strong>{c.is_demo ? " (Demo)" : ""}</td>
                          <td>{fmtRs(c.monthly_amount)}</td>
                          <td>{c.members}</td>
                          <td>{c.start_month}</td>
                          <td>{fmtRs(c.collected)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <button className="btn btn-ghost btn-sm" style={{ marginTop: 14 }}
                onClick={() => setDetail(null)}>Band Karein</button>
            </div>
          )}
        </div>
      )}

      {tab === "password" && (
        <ChangePassword onDone={(msg) => { setError(""); setNotice(msg); }} />
      )}

      {tab === "audit" && (
        <div className="card">
          <h3>Audit Log (aakhri 100)</h3>
          {logs.length === 0 ? <p className="muted">Abhi koi entry nahi.</p> : (
            <div className="table-scroll">
              <table>
                <thead><tr><th>Waqt</th><th>Action</th><th>Detail</th><th>Actor</th><th>IP</th></tr></thead>
                <tbody>
                  {logs.map((l, i) => (
                    <tr key={i}>
                      <td>{new Date(l.created_at).toLocaleString("en-GB")}</td>
                      <td><strong>{l.action}</strong></td>
                      <td>{l.detail || "—"}</td>
                      <td>{l.actor}</td>
                      <td>{l.ip || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </main>
  );
}

function Login({
  configured, needsSetup, onDone,
}: {
  configured: boolean; needsSetup: boolean; onDone: () => void;
}) {
  const [setup, setSetup] = useState(needsSetup);
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError("");
    if (setup && password.length < 8) {
      setError("Password kam az kam 8 characters ka rakhein.");
      return;
    }
    if (setup && password !== confirm) {
      setError("Dono password ek jaisay nahi hain, dobara likhein.");
      return;
    }
    setBusy(true);
    try {
      await api(setup ? "/api/setup" : "/api/login", {
        method: "POST",
        body: JSON.stringify(
          setup ? { phone, password, confirmPassword: confirm } : { phone, password }
        ),
      });
      onDone();
    } catch (e: any) {
      setError(e.message);
      if (!setup && /setup/i.test(e.message)) setSetup(true);
      if (setup && /pehle se set/i.test(e.message)) setSetup(false);
    } finally { setBusy(false); }
  };

  return (
    <main className="wrap">
      <div className="card login-card">
        <h1>CommitteeYaar Admin</h1>
        {setup ? (
          <>
            <p className="muted" style={{ marginBottom: 10 }}>
              <strong>Pehli dafa setup:</strong> apna admin number likhein aur
              naya password bana lein. Ye sirf ek dafa hoga — is ke baad
              setup hamesha ke liye band ho jayega.
            </p>
            <div className="error">
              Deploy ke foran baad ye password abhi set karein, link kisi ko
              share karne se pehle. Password kahin likh kar mehfooz rakhein,
              chat mein kabhi na bhejein.
            </div>
          </>
        ) : (
          <p className="muted" style={{ marginBottom: 18 }}>Sirf Hamad ke liye. Apna number aur admin password likhein.</p>
        )}
        {!configured && (
          <div className="error">DATABASE_URL set nahi hai — Vercel env check karein (README mein steps hain).</div>
        )}
        <div className="field">
          <label htmlFor="admin-phone">Mobile number</label>
          <input id="admin-phone" className="input" type="tel" inputMode="tel" autoComplete="tel"
            value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0335-9635567" />
        </div>
        <div className="field">
          <label htmlFor="admin-password">{setup ? "Naya password (kam az kam 8 characters)" : "Admin password"}</label>
          <input id="admin-password" className="input" type="password"
            autoComplete={setup ? "new-password" : "current-password"}
            value={password} onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !setup) void submit(); }} />
        </div>
        {setup && (
          <div className="field">
            <label htmlFor="admin-confirm">Password dobara likhein</label>
            <input id="admin-confirm" className="input" type="password" autoComplete="new-password"
              value={confirm} onChange={(e) => setConfirm(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") void submit(); }} />
          </div>
        )}
        {error && <div className="error">{error}</div>}
        <button className="btn" disabled={busy} onClick={submit}>
          {busy ? "Ek second…" : setup ? "Password Set Karein aur Login" : "Login Karein"}
        </button>
      </div>
    </main>
  );
}

function ChangePassword({ onDone }: { onDone: (msg: string) => void }) {
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError("");
    if (password.length < 8) { setError("Naya password kam az kam 8 characters ka rakhein."); return; }
    if (password !== confirm) { setError("Dono naye password ek jaisay nahi hain."); return; }
    setBusy(true);
    try {
      await api("/api/change-password", {
        method: "POST",
        body: JSON.stringify({ currentPassword: current, password, confirmPassword: confirm }),
      });
      setCurrent(""); setPassword(""); setConfirm("");
      onDone("Admin password badal gaya hai. Naya password mehfooz jagah likh lein.");
    } catch (e: any) {
      setError(e.message);
    } finally { setBusy(false); }
  };

  return (
    <div className="card" style={{ maxWidth: 480 }}>
      <h3>Admin Password Badlein</h3>
      <p className="muted" style={{ marginBottom: 14 }}>
        Purana password lazmi hai. Password database mein hash ho kar save
        hota hai, kisi ko nazar nahi aata.
      </p>
      <div className="field">
        <label htmlFor="cur-password">Purana password</label>
        <input id="cur-password" className="input" type="password" autoComplete="current-password"
          value={current} onChange={(e) => setCurrent(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="new-password">Naya password (kam az kam 8 characters)</label>
        <input id="new-password" className="input" type="password" autoComplete="new-password"
          value={password} onChange={(e) => setPassword(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="new-confirm">Naya password dobara likhein</label>
        <input id="new-confirm" className="input" type="password" autoComplete="new-password"
          value={confirm} onChange={(e) => setConfirm(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") void submit(); }} />
      </div>
      {error && <div className="error">{error}</div>}
      <button className="btn" disabled={busy} onClick={submit}>
        {busy ? "Ek second…" : "Password Badal Dein"}
      </button>
    </div>
  );
}
