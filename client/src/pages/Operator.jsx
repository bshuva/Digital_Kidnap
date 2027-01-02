import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { getSocket } from "../socket.js";
import { phoneActions } from "../data/phoneActions.js";

const uid = () => Math.random().toString(36).slice(2);

const AMBIENT_LINES = ["I can see you.", "Stay still a moment.", "Good. Keep going.", "…", "That's not the answer I expected."];

export default function Operator() {
  const { code } = useParams();
  const [live, setLive] = useState(false);
  const [ended, setEnded] = useState(false);
  const [statusText, setStatusText] = useState("Waiting for the participant's tab…");
  const [allowed, setAllowed] = useState([]);
  const [transcript, setTranscript] = useState([]);
  const [actionStatus, setActionStatus] = useState("Available once the participant confirms their terms.");
  const [freeLine, setFreeLine] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const socketRef = useRef(null);
  const transcriptRef = useRef(null);

  const ready = live && !ended;

  useEffect(() => {
    if (transcriptRef.current) transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight;
  }, [transcript]);

  useEffect(() => {
    const socket = getSocket();
    socketRef.current = socket;
    socket.connect();
    socket.emit("join", { room: code, role: "operator" });
    socket.on("relay", (d = {}) => {
      if (d.type === "state") {
        setLive(!!d.active);
        setEnded(!!d.ended);
        setAllowed(d.allowed || []);
        setActionStatus(d.ended ? "Session ended." : d.ready ? "Controls reflect the participant's permissions." : "Available once the participant confirms their terms.");
        setStatusText(d.ended ? "Session ended — nothing more can be sent" : d.active ? "Session live" : "Waiting for the participant's tab…");
      } else if (d.type === "action-result") {
        setActionStatus(d.text);
      } else if (d.type === "transcript") {
        setTranscript((t) => [...t, { id: uid(), who: d.who, text: d.text }]);
      }
    });
    relay({ type: "request-state" });
    return () => { socket.off("relay"); socket.disconnect(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  function relay(payload) { socketRef.current?.emit("relay", payload); }
  function send(text) { if (!ready || !text) return; relay({ type: "inject", text }); }
  function sendAction(action, query) { relay({ type: "phone-action", action, query }); }
  function sendFree() { const v = freeLine.trim(); if (!v) return; send(v); setFreeLine(""); }

  return (
    <div id="operatorRoot">
      <div className="op-wrap">
        <header>
          <h1>Operator Console</h1>
          <p>Kidnap 2026 — ad-lib lines straight into the participant's chat. Session <strong>{code}</strong>. This connects over the open internet, not just local Wi-Fi.</p>
        </header>
        <div className="status"><span className={"dot" + (live && !ended ? " live" : "")}></span><span>{statusText}</span></div>

        <div className="panel">
          <div className="panel-label">Quick lines</div>
          <div className="op-quick">
            <button disabled={!ready} onClick={() => send(AMBIENT_LINES[Math.floor(Math.random() * AMBIENT_LINES.length)])}>Ambient line<span>A short in-character beat</span></button>
            <button disabled={!ready} onClick={() => send("Prove it's you. Send a photo of your left hand. Nothing else in frame.")}>Request proof<span>Ask for a photo</span></button>
            <button disabled={!ready} onClick={() => send("The clock is still running.")}>Add pressure<span>Remind them of the clock</span></button>
            <button disabled={!ready} onClick={() => send("Check-in. How are you feeling?")}>Check in<span>Break tension, stay in voice</span></button>
          </div>
          <div className="panel-label" style={{ marginTop: 4 }}>Free line</div>
          <div className="op-row">
            <input placeholder="Type a line to send in character…" disabled={!ready} value={freeLine} onChange={(e) => setFreeLine(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") sendFree(); }} aria-label="Operator line" />
            <button disabled={!ready} onClick={sendFree}>Send</button>
          </div>
        </div>

        <div className="panel">
          <div className="panel-label">Simulated phone controls</div>
          <div role="status">{actionStatus}</div>
          <div className="op-quick">
            {Object.entries(phoneActions).filter(([k]) => k !== "search").map(([key, action]) => (
              <button key={key} disabled={!ready || !allowed.includes(key)} onClick={() => sendAction(key)}>{action.label}</button>
            ))}
          </div>
          <form className="op-row" onSubmit={(e) => { e.preventDefault(); const q = searchQuery.trim(); if (q && !(!ready || !allowed.includes("search"))) { sendAction("search", q); setSearchQuery(""); } }}>
            <input aria-label="Google search query" placeholder="Google search query…" maxLength={120} disabled={!ready || !allowed.includes("search")} value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} required />
            <button disabled={!ready || !allowed.includes("search")}>Search</button>
          </form>
          <div className="op-quick"><button disabled={!ready} onClick={() => relay({ type: "end-session" })}>End session</button></div>
        </div>

        <div className="panel">
          <div className="panel-label">Transcript (mirrored from the participant's tab)</div>
          <div className="transcript" ref={transcriptRef}>
            {transcript.length === 0 && <div className="empty">Nothing yet.</div>}
            {transcript.map((l) => <div key={l.id} className={"line " + (l.who === "u" ? "u" : "k")}>{l.text}</div>)}
          </div>
        </div>
      </div>
    </div>
  );
}
