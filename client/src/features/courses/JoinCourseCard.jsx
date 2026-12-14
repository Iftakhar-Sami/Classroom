import React, { useEffect, useState } from "react";
import { Search, Send, Clock3, Check, X } from "lucide-react";
import { api } from "../../api";
import { Card, GhostButton, Pill, SectionTitle } from "../../components/ui";
import { useData } from "../../data/DataContext";
import { C, RADIUS, SP, inputStyle, labelCaps, sans } from "../../theme/tokens";

const REQ_PILL = { pending: [C.amberTint, C.amber, "Waiting for teacher"], approved: [C.greenTint, C.green, "Approved"], declined: [C.redTint, C.red, "Declined"] };

/* Students find a course of the running semester by its title and send a
   join request to that course's teacher. Nothing to type but the title. */
export function JoinCourseCard({ semester }) {
  const { joinRequests, act } = useData();
  const [q, setQ] = useState("");
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setResults(null); setError(""); return; }
    setSearching(true);
    const t = setTimeout(() => {
      api.courses.search(term).then((r) => { setResults(r); setError(""); }).catch((e) => setError(e.message)).finally(() => setSearching(false));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const request = async (c) => {
    const r = await act(() => api.enrollments.request(c.id), ["joinRequests"]);
    if (!r) return;
    setSent(c);
    setResults((list) => list?.map((x) => (x.id === c.id ? { ...x, myStatus: "pending" } : x)));
  };
  const mine = joinRequests.slice(0, 6);

  return (
    <Card>
      <SectionTitle right={semester && <span style={{ fontSize: 11.5, color: C.mute }}>{semester.name}</span>}>Join a course</SectionTitle>
      <div style={{ display: "flex", alignItems: "center", gap: 8, height: 40, padding: "0 14px", borderRadius: RADIUS.md, border: `0.5px solid ${C.border}`, background: C.card }}>
        <Search size={14} color={C.mute} />
        <input value={q} onChange={(e) => { setQ(e.target.value); setSent(null); }} placeholder="Search by course title, e.g. Software Engineering" style={{ flex: 1, border: "none", outline: "none", background: "transparent", fontSize: 13, fontFamily: sans, color: C.ink }} />
        {q && <button onClick={() => setQ("")} style={{ border: "none", background: "transparent", cursor: "pointer", color: C.mute, display: "flex" }}><X size={13} /></button>}
      </div>
      {searching && <p style={{ fontSize: 12, color: C.mute, margin: `${SP.sm}px 0 0` }}>Searching…</p>}
      {error && <p style={{ fontSize: 12, color: C.pink, margin: `${SP.sm}px 0 0` }}>{error}</p>}
      {sent && (
        <div style={{ marginTop: SP.md, padding: "10px 14px", borderRadius: RADIUS.sm + 2, background: C.amberTint, color: C.amber, fontSize: 12.5, display: "flex", gap: SP.sm, alignItems: "center" }}>
          <Clock3 size={14} /> Request sent{sent.teacherName ? ` to ${sent.teacherName}` : ""}. You'll be added to {sent.code} once it's approved.
        </div>
      )}
      {results && !searching && (
        <div style={{ marginTop: SP.md, display: "flex", flexDirection: "column", gap: SP.sm }}>
          {results.length === 0 && <p style={{ fontSize: 12, color: C.mute, margin: 0 }}>No course this semester matches “{q.trim()}”.</p>}
          {results.map((c) => (
            <div key={c.id} style={{ display: "flex", alignItems: "center", gap: SP.md, padding: "10px 12px", border: `0.5px solid ${C.border}`, borderRadius: RADIUS.md }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: C.ink }}>{c.title}</p>
                <p style={{ margin: "2px 0 0", fontSize: 11.5, color: C.mute }}>{c.code} · {c.batch} · {c.credits} credits · {c.teacherName || "teacher not assigned yet"}</p>
              </div>
              {c.myStatus === "enrolled" && <Pill bg={C.greenTint} text={C.green}><Check size={10} style={{ verticalAlign: -1 }} /> Joined</Pill>}
              {c.myStatus === "pending" && <Pill bg={C.amberTint} text={C.amber}>Requested</Pill>}
              {c.myStatus === "none" && <GhostButton onClick={() => request(c)}><Send size={12} /> Ask to join</GhostButton>}
            </div>
          ))}
        </div>
      )}
      {mine.length > 0 && (
        <div style={{ marginTop: SP.lg, borderTop: `0.5px solid ${C.border}`, paddingTop: SP.md }}>
          <p style={{ ...labelCaps, margin: `0 0 ${SP.sm}px` }}>Your join requests</p>
          {mine.map((r) => {
            const [bg, text, label] = REQ_PILL[r.status];
            return (
              <div key={r.id} style={{ display: "flex", alignItems: "center", gap: SP.sm, marginBottom: 6 }}>
                <span style={{ fontSize: 12.5, fontWeight: 600, color: C.ink }}>{r.courseCode}</span>
                <span style={{ fontSize: 12, color: C.mute, flex: 1 }}>{r.courseTitle}{r.teacherName ? ` · ${r.teacherName}` : ""} · {r.at}</span>
                <Pill bg={bg} text={text}>{label}</Pill>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
