import { useState } from "react";
import { useNavigate } from "react-router-dom";

function randomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 5; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

export default function Landing() {
  const [code, setCode] = useState("");
  const navigate = useNavigate();

  function createSession() {
    navigate(`/session/${randomCode()}/operator`);
  }
  function joinSession(e) {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (c) navigate(`/session/${c}`);
  }

  return (
    <div className="landing">
      <div className="landing-card">
        <div className="eyebrow">Kidnap 2026</div>
        <h1>A live, consensual simulation</h1>
        <p className="note">
          One browser tab is the participant's phone. A second tab, on any device, anywhere,
          is the operator console. Everything shown is simulated and disclosed as such.
        </p>

        <div className="landing-block">
          <h2>Run a session</h2>
          <p className="small">Start a new session. You'll get the operator console and a link to send the participant.</p>
          <button className="cta" onClick={createSession}>Create session</button>
        </div>

        <div className="landing-block">
          <h2>Join as participant</h2>
          <form onSubmit={joinSession} className="landing-form">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Session code"
              maxLength={8}
              aria-label="Session code"
            />
            <button className="opt go" type="submit">Enter</button>
          </form>
        </div>

        <p className="small disclaimer">18+ · Prototype · all data shown is simulated · exit anytime with a safeword</p>
      </div>
    </div>
  );
}
