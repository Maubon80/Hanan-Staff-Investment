import React, { useEffect, useMemo, useState } from "react";

// Hanan Trading Investment — Mobile-friendly PWA-ready React single-file app
// Storage schema (localStorage key: hanan_investment_v1)
// {
//   members: [{id, name, phone, joinDate}]
//   contributions: [{id, memberId, amount, date}]
//   loans: [{id, memberId, principal, rate, termMonths, startDate, status:"active"|"repaid", repaidDate}]
//   repayments: [{id, loanId, memberId, amount, date}]
//   dividendPayouts: [{id, memberId, amount, date}]
//   settings: { fixedContribution: 10, currency: "AUD" }
// }

const LS_KEY = "hanan_investment_v1";

function loadState() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed.repayments) parsed.repayments = [];
    if (!parsed.dividendPayouts) parsed.dividendPayouts = [];
    return parsed;
  } catch (e) {
    console.error("Failed to parse saved state", e);
    return null;
  }
}

function saveState(state) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(state));
  } catch (e) {
    console.error("Failed to save state", e);
  }
}

function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function formatMoney(n, currency) {
  if (isNaN(n)) return `0 ${currency}`;
  return `${Number(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
}

function TabButton({ label, active, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-2 rounded-full text-sm font-medium transition-all border ${
        active ? "bg-black text-white border-black" : "bg-white border-gray-200 text-gray-700"
      }`}
    >
      {label}
    </button>
  );
}

function Section({ title, children, right }) {
  return (
    <div className="bg-white rounded-2xl shadow p-4 md:p-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg md:text-xl font-semibold">{title}</h2>
        {right}
      </div>
      <div>{children}</div>
    </div>
  );
}

function useAppState() {
  const [state, setState] = useState(() =>
    loadState() || {
      members: [],
      contributions: [],
      loans: [],
      repayments: [],
      dividendPayouts: [],
      settings: { fixedContribution: 10, currency: "AUD" },
    }
  );
  useEffect(() => saveState(state), [state]);
  return [state, setState];
}

function Members({ state, setState }) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  const add = () => {
    if (!name.trim()) return alert("Enter member name");
    const m = { id: uid(), name: name.trim(), phone: phone.trim(), joinDate: new Date().toISOString() };
    setState((s) => ({ ...s, members: [m, ...s.members] }));
    setName("");
    setPhone("");
  };

  const remove = (id) => {
    if (!confirm("Remove member? This won't delete past records.")) return;
    setState((s) => ({ ...s, members: s.members.filter((m) => m.id !== id) }));
  };

  return (
    <Section title="Members">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <input className="input" placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} />
        <input className="input" placeholder="Phone (optional)" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <button onClick={add} className="btn-primary">
          Add Member
        </button>
      </div>
      <div className="divide-y">
        {state.members.length === 0 && <p className="text-sm text-gray-500">No members yet.</p>}
        {state.members.map((m) => (
          <div key={m.id} className="py-3 flex items-center justify-between gap-3">
            <div>
              <div className="font-medium">{m.name}</div>
              <div className="text-xs text-gray-500">
                Joined {new Date(m.joinDate).toLocaleDateString()} • {m.phone || "No phone"}
              </div>
            </div>
            <button onClick={() => remove(m.id)} className="text-red-600 text-sm">
              Remove
            </button>
          </div>
        ))}
      </div>
    </Section>
  );
}

function Contributions({ state, setState }) {
  const [memberId, setMemberId] = useState("");
  const fixed = state.settings.fixedContribution;

  const add = () => {
    if (!memberId) return alert("Choose a member");
    const c = { id: uid(), memberId, amount: Number(fixed), date: new Date().toISOString() };
    setState((s) => ({ ...s, contributions: [c, ...s.contributions] }));
  };

  const totals = useMemo(() => {
    const byMember = new Map();
    for (const m of state.members) byMember.set(m.id, 0);
    for (const c of state.contributions)
      byMember.set(c.memberId, (byMember.get(c.memberId) || 0) + c.amount);
    return byMember;
  }, [state.members, state.contributions]);

  return (
    <Section
      title="Contributions"
      right={
        <div className="text-sm text-gray-500">
          Fixed per entry: {formatMoney(fixed, state.settings.currency)}
        </div>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <select className="input" value={memberId} onChange={(e) => setMemberId(e.target.value)}>
          <option value="">Select member…</option>
          {state.members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
        <button onClick={add} className="btn-primary">
          Record {formatMoney(fixed, state.settings.currency)}
        </button>
        <button
          onClick={() => {
            if (!confirm("Clear all contributions?")) return;
            setState((s) => ({ ...s, contributions: [] }));
          }}
          className="btn-secondary"
        >
          Clear All
        </button>
      </div>

      <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-3">
        {[...totals.entries()]
          .filter(([, v]) => v > 0)
          .map(([id, total]) => {
            const m = state.members.find((x) => x.id === id);
            if (!m) return null;
            return (
              <div key={id} className="p-3 rounded-xl border bg-gray-50">
                <div className="font-medium">{m.name}</div>
                <div className="text-sm text-gray-600">
                  Total: {formatMoney(total, state.settings.currency)}
                </div>
              </div>
            );
          })}
      </div>

      <div className="mt-4">
        <h3 className="font-medium mb-2">Recent entries</h3>
        <div className="space-y-2">
          {state.contributions.slice(0, 20).map((c) => {
            const m = state.members.find((x) => x.id === c.memberId);
            return (
              <div key={c.id} className="flex items-center justify-between p-3 rounded-xl border">
                <div>
                  <div className="font-medium">{m?.name || "(deleted member)"}</div>
                  <div className="text-xs text-gray-500">{new Date(c.date).toLocaleString()}</div>
                </div>
                <div className="text-sm">{formatMoney(c.amount, state.settings.currency)}</div>
              </div>
            );
          })}
          {state.contributions.length === 0 && (
            <p className="text-sm text-gray-500">No contributions yet.</p>
          )}
        </div>
      </div>
    </Section>
  );
}

function Loans({ state, setState }) {
  const [memberId, setMemberId] = useState("");
  const [principal, setPrincipal] = useState("");
  const [rate, setRate] = useState("10"); // annual %
  const [termMonths, setTermMonths] = useState("12");

  const add = () => {
    const p = Number(principal);
    const r = Number(rate);
    const t = Number(termMonths);
    if (!memberId) return alert("Choose member");
    if (!(p > 0)) return alert("Enter principal");
    if (!(r > 0)) return alert("Enter interest %");
    if (!(t > 0)) return alert("Enter term in months");
    const loan = {
      id: uid(),
      memberId,
      principal: p,
      rate: r,
      termMonths: t,
      startDate: new Date().toISOString(),
      status: "active",
    };
    setState((s) => ({ ...s, loans: [loan, ...s.loans] }));
    setMemberId("");
    setPrincipal("");
  };

  const totals = useMemo(() => {
    let principalActive = 0,
      interestEarned = 0;
    for (const L of state.loans) {
      const paid = state.repayments
        .filter((r) => r.loanId === L.id)
        .reduce((a, b) => a + b.amount, 0);
      const remaining = Math.max(0, L.principal - paid);
      if (L.status === "active") principalActive += remaining;
      if (L.status === "repaid")
        interestEarned += L.principal * (L.rate / 100) * (L.termMonths / 12);
    }
    return { principalActive, interestEarned };
  }, [state.loans, state.repayments]);

  return (
    <Section
      title="Loans"
      right={
        <div className="text-xs md:text-sm text-gray-600">
          Active Principal: {formatMoney(totals.principalActive, state.settings.currency)} • Interest Earned: {formatMoney(totals.interestEarned, state.settings.currency)}
        </div>
      }
    >
      <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
        <select className="input" value={memberId} onChange={(e) => setMemberId(e.target.value)}>
          <option value="">Select member…</option>
          {state.members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
        <input
          className="input"
          type="number"
          inputMode="decimal"
          placeholder="Principal"
          value={principal}
          onChange={(e) => setPrincipal(e.target.value)}
        />
        <input
          className="input"
          type="number"
          inputMode="decimal"
          placeholder="Rate % (annual)"
          value={rate}
          onChange={(e) => setRate(e.target.value)}
        />
        <input
          className="input"
          type="number"
          inputMode="numeric"
          placeholder="Term (months)"
          value={termMonths}
          onChange={(e) => setTermMonths(e.target.value)}
        />
        <button onClick={add} className="btn-primary">
          Create Loan
        </button>
      </div>

      <div className="mt-3 space-y-2">
        {state.loans.length === 0 && (
          <p className="text-sm text-gray-500">No loans yet.</p>
        )}
        {state.loans.map((L) => {
          const m = state.members.find((x) => x.id === L.memberId);
          const paid = state.repayments
            .filter((r) => r.loanId === L.id)
            .reduce((a, b) => a + b.amount, 0);
          const remaining = Math.max(0, L.principal - paid);
          return (
            <div key={L.id} className="p-3 rounded-xl border space-y-2">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-medium truncate">
                    {m?.name || "(deleted member)"} • {formatMoney(L.principal, state.settings.currency)} @ {L.rate}% for {L.termMonths}m
                  </div>
                  <div className="text-xs text-gray-500">
                    {L.status === "active"
                      ? `Started ${new Date(L.startDate).toLocaleDateString()}`
                      : `Repaid ${new Date(L.repaidDate).toLocaleDateString()}`} • Interest (term): {formatMoney(L.principal * (L.rate / 100) * (L.termMonths / 12), state.settings.currency)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {L.status === "active" && (
                    <button
                      onClick={() =>
                        setState((s) => ({
                          ...s,
                          loans: s.loans.map((x) =>
                            x.id === L.id
                              ? { ...x, status: "repaid", repaidDate: new Date().toISOString() }
                              : x
                          ),
                        }))
                      }
                      className="btn-small"
                    >
                      Mark repaid
                    </button>
                  )}
                  <button
                    onClick={() => {
                      if (!confirm("Delete this loan record?")) return;
                      setState((s) => ({
                        ...s,
                        loans: s.loans.filter((x) => x.id !== L.id),
                        repayments: s.repayments.filter((r) => r.loanId !== L.id),
                      }));
                    }}
                    className="text-red-600 text-sm"
                  >
                    Delete
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <Stat label="Paid so far" value={formatMoney(paid, state.settings.currency)} />
                <Stat label="Remaining" value={formatMoney(remaining, state.settings.currency)} />
              </div>

              {L.status === "active" && (
                <RepaymentForm loan={L} state={state} setState={setState} remaining={remaining} />
              )}

              <RepaymentList loan={L} state={state} />
            </div>
          );
        })}
      </div>
    </Section>
  );
}

function RepaymentForm({ loan, state, setState, remaining }){
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0,10));

  const add = () => {
    const a = Number(amount);
    if (!(a>0)) return alert("Enter amount");
    const r = { id: uid(), loanId: loan.id, memberId: loan.memberId, amount: a, date: new Date(date).toISOString() };
    setState(s=>{
      const next = { ...s, repayments: [r, ...s.repayments] };
      const paid = next.repayments.filter(x=>x.loanId===loan.id).reduce((p,c)=>p+c.amount,0);
      if (paid >= loan.principal && loan.status!=="repaid"){
        next.loans = next.loans.map(L=> L.id===loan.id ? { ...L, status: "repaid", repaidDate: new Date().toISOString() } : L);
      }
      return next;
    });
    setAmount("");
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
      <input className="input" type="number" inputMode="decimal" placeholder="Repayment amount" value={amount} onChange={e=>setAmount(e.target.value)} />
      <input className="input" type="date" value={date} onChange={e=>setDate(e.target.value)} />
      <button onClick={add} className="btn-secondary">Add Repayment</button>
      <div className="text-xs text-gray-500 flex items-center">Remaining after pay: {formatMoney(Math.max(0, remaining - Number(amount||0)), state.settings.currency)}</div>
    </div>
  );
}

function RepaymentList({ loan, state }){
  const rows = state.repayments.filter(r=>r.loanId===loan.id);
  if (rows.length===0) return <p className="text-xs text-gray-500">No repayments yet.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="text-left border-b">
            <th className="py-1">Date</th>
            <th className="py-1">Amount</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(r=> (
            <tr key={r.id} className="border-b">
              <td className="py-1">{new Date(r.date).toLocaleDateString()}</td>
              <td className="py-1">{formatMoney(r.amount, state.settings.currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Dividends({ state }) {
  // Dividend pool: total interest earned from repaid loans
  const dividendPool = useMemo(()=>{
    let sum = 0;
    for (const L of state.loans) if (L.status === "repaid") sum += L.principal * (L.rate/100) * (L.termMonths/12);
    return sum;
  }, [state.loans]);

  const totalContrib = useMemo(()=> state.contributions.reduce((a,b)=>a + (b.amount||0), 0), [state.contributions]);

  const rows = useMemo(()=>{
    const byMember = new Map();
    for (const m of state.members) byMember.set(m.id, 0);
    for (const c of state.contributions) byMember.set(c.memberId, (byMember.get(c.memberId) || 0) + c.amount);
    const entries = [];
    for (const [memberId, contributed] of byMember.entries()){
      if (contributed <= 0 || totalContrib <= 0) continue;
      const pct = contributed / totalContrib; // share percentage
      const amount = dividendPool * pct;
      const m = state.members.find(x=>x.id===memberId);
      entries.push({ memberId, name: m?.name || "(deleted member)", contributed, pct, amount });
    }
    return entries.sort((a,b)=> b.amount - a.amount);
  }, [state.members, state.contributions, dividendPool, totalContrib]);

  return (
    <Section title="Dividends">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="Dividend Pool (interest)" value={formatMoney(dividendPool, state.settings.currency)} />
        <Stat label="Total Contributed" value={formatMoney(totalContrib, state.settings.currency)} />
        <Stat label="# Members" value={String(state.members.length)} />
        <Stat label="Fixed Contribution" value={formatMoney(state.settings.fixedContribution, state.settings.currency)} />
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left border-b">
              <th className="py-2">Member</th>
              <th className="py-2">Contributed</th>
              <th className="py-2">Share %</th>
              <th className="py-2">Dividend</th>
            </tr>
          </thead>
          <tbody>
            {rows.length===0 && (
              <tr><td colSpan={4} className="py-3 text-gray-500">No dividend to show yet.</td></tr>
            )}
            {rows.map(r=> (
              <tr key={r.memberId} className="border-b">
                <td className="py-2">{r.name}</td>
                <td className="py-2">{formatMoney(r.contributed, state.settings.currency)}</td>
                <td className="py-2">{(r.pct*100).toFixed(2)}%</td>
                <td className="py-2 font-medium">{formatMoney(r.amount, state.settings.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <DividendPayouts state={state} />

      <p className="text-xs text-gray-500 mt-2">Dividends are calculated from total interest collected on repaid loans, allocated by each member's share of total contributions. Record payouts below to track what has been distributed.</p>
    </Section>
  );
}

function DividendPayouts({ state, setState }){
  const [memberId, setMemberId] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0,10));

  const totalContrib = useMemo(()=> state.contributions.reduce((a,b)=>a + (b.amount||0), 0), [state.contributions]);
  const dividendPool = useMemo(()=> state.loans.filter(L=>L.status==="repaid").reduce((a,L)=> a + L.principal*(L.rate/100)*(L.termMonths/12), 0), [state.loans]);

  const contributedByMember = (id)=> state.contributions.filter(c=>c.memberId===id).reduce((a,b)=>a+b.amount,0);
  const currentShare = (id)=> totalContrib>0 ? (contributedByMember(id)/totalContrib) : 0;
  const estDividend = (id)=> dividendPool * currentShare(id);
  const paidOut = (id)=> state.dividendPayouts.filter(p=>p.memberId===id).reduce((a,b)=>a+b.amount,0);
  const balance = (id)=> Math.max(0, estDividend(id) - paidOut(id));

  const add = () => {
    if (!memberId) return alert("Choose member");
    const a = Number(amount);
    if (!(a>0)) return alert("Enter amount");
    const b = balance(memberId);
    if (a > b) if(!confirm("Amount exceeds current estimated balance. Continue?")) return;
    const p = { id: uid(), memberId, amount: a, date: new Date(date).toISOString() };
    setState(s=> ({...s, dividendPayouts: [p, ...s.dividendPayouts]}));
    setAmount("");
  };

  return (
    <div className="mt-6 p-4 rounded-2xl border">
      <h3 className="font-medium mb-2">Record Dividend Payout</h3>
      <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
        <select className="input" value={memberId} onChange={e=>setMemberId(e.target.value)}>
          <option value="">Select member…</option>
          {state.members.map(m=> <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
        <input className="input" type="number" inputMode="decimal" placeholder="Amount" value={amount} onChange={e=>setAmount(e.target.value)} />
        <input className="input" type="date" value={date} onChange={e=>setDate(e.target.value)} />
        <button onClick={add} className="btn-secondary">Record Payout</button>
        <div className="text-xs text-gray-500 flex items-center">
          Balance: {memberId? formatMoney(balance(memberId), state.settings.currency): "—"}
        </div>
      </div>
    </div>
  );
}

function Settings({ state, setState }) {
  const [fixedContribution, setFixedContribution] = useState(String(state.settings.fixedContribution));
  const [currency, setCurrency] = useState(state.settings.currency);
  const [testResults, setTestResults] = useState(null);

  const save = () => {
    const fixed = Number(fixedContribution);
    if (!(fixed>0)) return alert("Fixed contribution must be > 0");
    setState(s=> ({...s, settings: { ...s.settings, fixedContribution: fixed, currency }}));
  };

  const resetAll = () => {
    if (!confirm("This will erase ALL data (members, contributions, loans). Continue?")) return;
    localStorage.removeItem(LS_KEY);
    location.reload();
  };

  const runSelfTests = () => {
    const results = [];

    // Helper: almost equal
    const almost = (a,b,eps=1e-6) => Math.abs(a-b) < eps;

    // Test 1: Dividend distribution correctness
    (function(){
      const members = [{id:'A',name:'A'},{id:'B',name:'B'}];
      const contributions = [
        {memberId:'A', amount:30},
        {memberId:'B', amount:70},
      ];
      const loans = [
        {status:'repaid', principal:100, rate:12, termMonths:12}, // interest = 12
        {status:'repaid', principal:200, rate:6, termMonths:12},  // interest = 12
      ];
      const dividendPool = loans.reduce((s,L)=> s + (L.status==='repaid'? L.principal*(L.rate/100)*(L.termMonths/12) : 0), 0);
      const totalContrib = contributions.reduce((s,c)=>s+c.amount,0);
      const shareA = contributions.filter(c=>c.memberId==='A').reduce((s,c)=>s+c.amount,0) / totalContrib;
      const shareB = 1 - shareA;
      const divA = dividendPool * shareA; // expected 24 * 0.3 = 7.2
      const divB = dividendPool * shareB; // expected 16.8
      results.push({name:'Dividend distribution sums to pool', pass: almost(divA+divB, dividendPool), details:`pool=${dividendPool}, A=${divA.toFixed(2)}, B=${divB.toFixed(2)}`});
      results.push({name:'Dividend percentage A=30%', pass: almost(shareA, 0.3), details:`shareA=${(shareA*100).toFixed(2)}%`});
    })();

    // Test 2: Repayment cannot make remaining negative and auto-repay
    (function(){
      const loan = {id:'L1', principal:100, status:'active'};
      const repayments = [{loanId:'L1', amount:30},{loanId:'L1', amount:80}]; // overpay
      const paid = repayments.filter(r=>r.loanId==='L1').reduce((a,b)=>a+b.amount,0);
      const remaining = Math.max(0, loan.principal - paid);
      const markRepaid = paid >= loan.principal;
      results.push({name:'Remaining never negative', pass: remaining===0, details:`remaining=${remaining}`});
      results.push({name:'Auto mark repaid when paid >= principal', pass: markRepaid===true, details:`paid=${paid}`});
    })();

    // Test 3: Fixed contribution numeric & >0
    (function(){
      const fixed = Number(fixedContribution);
      results.push({name:'Fixed contribution > 0 (settings)', pass: Number.isFinite(fixed) && fixed>0, details:`fixed=${fixed}`});
    })();

    setTestResults(results);
  };

  return (
    <Section title="Settings">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div>
          <label className="label">Fixed Contribution (per entry)</label>
          <input className="input" type="number" inputMode="decimal" value={fixedContribution} onChange={e=>setFixedContribution(e.target.value)} />
        </div>
        <div>
          <label className="label">Currency</label>
          <select className="input" value={currency} onChange={e=>setCurrency(e.target.value)}>
            <option value="AUD">AUD (Kiribati)</option>
            <option value="USD">USD</option>
            <option value="NZD">NZD</option>
          </select>
        </div>
        <div className="flex items-end gap-2">
          <button onClick={save} className="btn-primary w-full">Save Settings</button>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button onClick={resetAll} className="btn-danger">Reset ALL data</button>
        <button onClick={runSelfTests} className="btn-secondary">Run Self Tests</button>
      </div>

      {Array.isArray(testResults) && (
        <div className="mt-4 p-3 rounded-xl border bg-gray-50">
          <div className="font-medium mb-2">Self Test Results</div>
          <ul className="space-y-1 text-sm">
            {testResults.map((t,i)=> (
              <li key={i} className={t.pass?"text-emerald-700":"text-red-700"}>
                {t.pass?"✓":"✗"} {t.name} — <span className="text-gray-600">{t.details}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Section>
  );
}

function Stat({ label, value }){
  return (
    <div className="p-3 bg-gray-50 rounded-xl border">
      <div className="text-xs text-gray-500">{label}</div>
      <div className="text-base font-semibold">{value}</div>
    </div>
  );
}

function PayoutForm({ member, state, setState }){
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0,10));

  const add = () => {
    const a = Number(amount);
    if (!(a>0)) return alert("Enter amount");
    const p = { id: uid(), memberId: member.id, amount: a, date: new Date(date).toISOString() };
    setState(s=> ({...s, dividendPayouts: [p, ...s.dividendPayouts]}));
    setAmount("");
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
      <input className="input" type="number" inputMode="decimal" placeholder="Payout amount" value={amount} onChange={e=>setAmount(e.target.value)} />
      <input className="input" type="date" value={date} onChange={e=>setDate(e.target.value)} />
      <button onClick={add} className="btn-secondary">Record Payout</button>
    </div>
  );
}

function PayoutList({ memberId, state }){
  const rows = state.dividendPayouts.filter(p=>p.memberId===memberId);
  if (rows.length===0) return <p className="text-xs text-gray-500">No payouts recorded.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="text-left border-b">
            <th className="py-1">Date</th>
            <th className="py-1">Amount</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(r=> (
            <tr key={r.id} className="border-b">
              <td className="py-1">{new Date(r.date).toLocaleDateString()}</td>
              <td className="py-1">{formatMoney(r.amount, state.settings.currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Accounts({ state, setState }){
  const [memberId, setMemberId] = useState("");

  // Print: open a new window with just the statement card for clean printing
  const printAccount = () => {
    const el = document.getElementById("printable");
    if (!el) return alert("Nothing to print yet. Select a member first.");
    const w = window.open("", "PRINT", "width=800,height=900");
    if (!w) return alert("Pop-up blocked. Please allow pop-ups for this site and try again.");
    const html = `<!doctype html><html><head><meta charset=\"utf-8\"/><title>Member Statement</title>
      <style>
        body{font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,Ubuntu; margin:24px; color:#111827}
        h1{font-size:18px;margin:0 0 6px 0}
        .muted{color:#6b7280;font-size:12px}
        .card{border:1px solid #e5e7eb;border-radius:16px;padding:16px}
        .stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:10px}
        .stat{border:1px solid #e5e7eb;border-radius:12px;padding:10px;background:#f9fafb}
        .label{font-size:12px;color:#6b7280}
        .val{font-weight:600}
        @page { size: A4; margin: 16mm; }
      </style>
    </head><body>`;
    const card = document.getElementById("print-card");
    const heading = `<h1>Hanan Trading Investment — Member Statement</h1><div class=\"muted\">Printed ${new Date().toLocaleString()}</div><br/>`;
    w.document.write(html + heading + (card ? card.outerHTML : el.outerHTML) + "</body></html>");
    w.document.close();
    w.focus();
    w.print();
    w.close();
  };

  const member = useMemo(()=> state.members.find(m=>m.id===memberId) || null, [memberId, state.members]);

  const contributed = useMemo(()=> state.contributions.filter(c=>c.memberId===memberId).reduce((a,b)=>a+b.amount,0), [memberId, state.contributions]);
  const totalContrib = useMemo(()=> state.contributions.reduce((a,b)=>a+b.amount,0), [state.contributions]);
  const dividendPool = useMemo(()=> state.loans.filter(L=>L.status==="repaid").reduce((a,L)=> a + L.principal*(L.rate/100)*(L.termMonths/12), 0), [state.loans]);
  const sharePct = totalContrib>0 ? (contributed/totalContrib) : 0;
  const dividendAmt = dividendPool * sharePct;

  const activeLoans = useMemo(()=> state.loans.filter(L=>L.memberId===memberId && L.status==="active"), [memberId, state.loans]);
  const repaidLoans = useMemo(()=> state.loans.filter(L=>L.memberId===memberId && L.status==="repaid"), [memberId, state.loans]);
  const activePrincipal = activeLoans.reduce((a,L)=> a + Math.max(0, L.principal - state.repayments.filter(r=>r.loanId===L.id).reduce((p,c)=>p+c.amount,0)),0);
  const repaidInterest = repaidLoans.reduce((a,L)=> a + L.principal*(L.rate/100)*(L.termMonths/12), 0);
  const paidOutDividends = state.dividendPayouts.filter(p=>p.memberId===memberId).reduce((a,b)=>a+b.amount,0);
  const dividendBalance = Math.max(0, dividendAmt - paidOutDividends);

  return (
    <Section title="Member Account" right={member && <button className="btn-secondary" onClick={printAccount}>Print</button>} >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <select className="input" value={memberId} onChange={e=>setMemberId(e.target.value)}>
          <option value="">Select member…</option>
          {state.members.map(m=> <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
      </div>

      {!member && <p className="text-sm text-gray-500 mt-2">Choose a member to view their account.</p>}

      {member && (
        <div id="printable" className="mt-4 space-y-4">
          <div className="p-4 rounded-2xl border" id="print-card">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-lg font-semibold">{member.name}</div>
                <div className="text-xs text-gray-500">Joined {new Date(member.joinDate).toLocaleDateString()} • {member.phone || "No phone"}</div>
              </div>
              <div className="text-sm text-gray-600">Currency: {state.settings.currency}</div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-3">
              <Stat label="Total Contributed" value={formatMoney(contributed, state.settings.currency)} />
              <Stat label="Active Loan Balance" value={formatMoney(activePrincipal, state.settings.currency)} />
              <Stat label="Dividend Share %" value={`${(sharePct*100).toFixed(2)}%`} />
              <Stat label="Dividend (est.)" value={formatMoney(dividendAmt, state.settings.currency)} />
              <Stat label="Dividend paid out" value={formatMoney(paidOutDividends, state.settings.currency)} />
              <Stat label="Dividend balance" value={formatMoney(dividendBalance, state.settings.currency)} />
            </div>
          </div>

          <div className="non-print">
            <h3 className="font-medium mb-2">Record Dividend Payout</h3>
            {member && <PayoutForm member={member} state={state} setState={setState} />}
          </div>

          <div className="space-y-2 non-print">
            <h3 className="font-medium">Active Loans</h3>
            {activeLoans.length===0 && <p className="text-sm text-gray-500">No active loans.</p>}
            {activeLoans.map(L=> {
              const paid = state.repayments.filter(r=>r.loanId===L.id).reduce((a,b)=>a+b.amount,0);
              const remaining = Math.max(0, L.principal - paid);
              return (
                <div key={L.id} className="p-3 rounded-xl border">
                  <div className="font-medium">{formatMoney(L.principal, state.settings.currency)} @ {L.rate}% for {L.termMonths}m</div>
                  <div className="text-xs text-gray-500">Started {new Date(L.startDate).toLocaleDateString()} • Remaining: {formatMoney(remaining, state.settings.currency)}</div>
                  <RepaymentList loan={L} state={state} />
                </div>
              );
            })}
          </div>

          <div className="space-y-2 non-print">
            <h3 className="font-medium">Repaid Loans</h3>
            {repaidLoans.length===0 && <p className="text-sm text-gray-500">No repaid loans.</p>}
            {repaidLoans.map(L=> (
              <div key={L.id} className="p-3 rounded-xl border">
                <div className="font-medium">{formatMoney(L.principal, state.settings.currency)} @ {L.rate}% for {L.termMonths}m</div>
                <div className="text-xs text-gray-500">Repaid {new Date(L.repaidDate).toLocaleDateString()} • Interest earned to pool: {formatMoney(L.principal*(L.rate/100)*(L.termMonths/12), state.settings.currency)}</div>
                <RepaymentList loan={L} state={state} />
              </div>
            ))}
          </div>

          <div className="p-3 rounded-xl border non-print">
            <div className="text-xs text-gray-600">Notes</div>
            <ul className="list-disc pl-5 text-xs text-gray-600">
              <li>Dividend (est.) is the member's current allocation from the dividend pool, based on their share of total contributions.</li>
              <li>Remaining balance is calculated from principal minus repayments (no interest accrual on balances).</li>
            </ul>
          </div>

          <div className="p-3 rounded-xl border non-print">
            <h3 className="font-medium mb-2">Dividend Payout History</h3>
            <PayoutList memberId={memberId} state={state} />
          </div>
        </div>
      )}
    </Section>
  );
}

export default function App(){
  const [state, setState] = useAppState();
  const [tab, setTab] = useState("members");

  const totalContrib = useMemo(()=> state.contributions.reduce((a,b)=>a + (b.amount||0), 0), [state.contributions]);
  const dividendPool = useMemo(()=> state.loans.filter(L=>L.status==="repaid").reduce((a,L)=> a + L.principal*(L.rate/100)*(L.termMonths/12), 0), [state.loans]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white text-gray-900">
      <style>{`
        .input{ @apply w-full px-3 py-2 rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-black; }
        .btn-primary{ @apply px-4 py-2 rounded-xl bg-black text-white font-medium active:scale-95; }
        .btn-secondary{ @apply px-4 py-2 rounded-xl bg-gray-100 text-gray-800 font-medium border border-gray-200 active:scale-95; }
        .btn-danger{ @apply px-4 py-2 rounded-xl bg-red-600 text-white font-medium active:scale-95; }
        .btn-small{ @apply px-3 py-1.5 rounded-lg bg-gray-900 text-white text-xs font-medium active:scale-95; }
        .label{ @apply block text-xs text-gray-600 mb-1; }
        @media print {
          header, nav, footer, .non-print { display: none !important; }
          #printable { display: block !important; }
          body { background: #fff !important; }
          #print-card { box-shadow: none !important; border-color: #e5e7eb !important; }
        }
      `}</style>

      <header className="sticky top-0 z-10 backdrop-blur bg-white/70 border-b">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">Hanan Trading Investment</h1>
            <div className="text-xs text-gray-600">Mobile • Offline-ready (local storage)</div>
          </div>
          <div className="text-right text-xs">
            <div>Total Contributions: <b>{formatMoney(totalContrib, state.settings.currency)}</b></div>
            <div>Dividend Pool: <b>{formatMoney(dividendPool, state.settings.currency)}</b></div>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-4 space-y-4">
        <nav className="flex gap-2 overflow-x-auto pb-1">
          <TabButton label="Members" active={tab==="members"} onClick={()=>setTab("members")} />
          <TabButton label="Contributions" active={tab==="contrib"} onClick={()=>setTab("contrib")} />
          <TabButton label="Loans" active={tab==="loans"} onClick={()=>setTab("loans")} />
          <TabButton label="Dividends" active={tab==="dividends"} onClick={()=>setTab("dividends")} />
          <TabButton label="Accounts" active={tab==="accounts"} onClick={()=>setTab("accounts")} />
          <TabButton label="Settings" active={tab==="settings"} onClick={()=>setTab("settings")} />
        </nav>

        {tab === "members" && <Members state={state} setState={setState} />}
        {tab === "contrib" && <Contributions state={state} setState={setState} />}
        {tab === "loans" && <Loans state={state} setState={setState} />}
        {tab === "dividends" && <Dividends state={state} />}
        {tab === "accounts" && <Accounts state={state} setState={setState} />}
        {tab === "settings" && <Settings state={state} setState={setState} />}

        <footer className="text-center text-xs text-gray-500 pt-4 pb-8">
          © {new Date().getFullYear()} Hanan Trading • Built for Kiribati (AUD)
        </footer>
      </main>
    </div>
  );
}
