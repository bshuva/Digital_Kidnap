import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { getSocket } from "../socket.js";
import { phoneActions, musicSelections, HARD_LIMIT_OPTIONS } from "../data/phoneActions.js";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const uid = () => Math.random().toString(36).slice(2);

export default function Participant() {
  const { code } = useParams();
  const [stage, setStage] = useState("splash"); // splash | perm | live
  const [messages, setMessages] = useState([]);
  const [tray, setTray] = useState(null); // {kind, ...}
  const [picked, setPicked] = useState([]);
  const [screen, setScreen] = useState({ title: "Home screen", detail: "The phone is ready.", items: [], wallpaper: false });
  const [musicTrack, setMusicTrack] = useState(null);
  const [chatMinimized, setChatMinimized] = useState(false);
  const [replyEnabled, setReplyEnabled] = useState(false);
  const [replyValue, setReplyValue] = useState("");
  const [safeVisible, setSafeVisible] = useState(false);
  const [statusText, setStatusText] = useState("online · identity hidden");
  const [netStatus, setNetStatus] = useState("Connecting…");
  const [clock, setClock] = useState("");
  const [approval, setApproval] = useState(null); // {label}

  const logRef = useRef(null);
  const abortedRef = useRef(false);
  const rejectRef = useRef(null);
  const finishRef = useRef(null);
  const approvalPendingRef = useRef(false);
  const sessionActiveRef = useRef(false);
  const sessionEndedRef = useRef(false);
  const accessedRef = useRef(new Set(["Your screen", "This chat"]));
  const feedOffsetRef = useRef(0);
  const prevMusicRef = useRef(-1);
  const SRef = useRef({
    intensity: 50, pref: "No preference", control: "Basic control",
    hard: [], soft: [], time: "1 hour", safeword: "pineapple"
  });
  const socketRef = useRef(null);
  const trayResolveRef = useRef(null);

  const consoleUrl = `${location.origin}/session/${code}/operator`;

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [messages, tray]);

  useEffect(() => {
    function tick() {
      setClock(new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date()));
    }
    tick();
    const t = setInterval(tick, 15000);
    return () => clearInterval(t);
  }, []);

  // --- socket wiring ---
  useEffect(() => {
    const socket = getSocket();
    socketRef.current = socket;
    socket.connect();
    socket.emit("join", { room: code, role: "participant" });
    socket.on("connect", () => setNetStatus("Connected"));
    socket.on("disconnect", () => setNetStatus("Connection interrupted. The operator may need to reconnect."));
    socket.on("relay", (d = {}) => {
      if (d.type === "inject" && sessionActiveRef.current && !sessionEndedRef.current && !abortedRef.current && typeof d.text === "string") {
        say(d.text, "k", 0);
      } else if (d.type === "phone-action") {
        const query = typeof d.query === "string" ? d.query.trim().slice(0, 120) : "";
        if (d.action !== "search" || query) performAction(d.action, query);
      } else if (d.type === "end-session" && !abortedRef.current) {
        finishRef.current?.();
      } else if (d.type === "request-state") {
        broadcastState();
      }
    });
    broadcastState();
    return () => {
      socket.emit("leave", { room: code });
      socket.off("relay");
      socket.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  function relay(payload) {
    socketRef.current?.emit("relay", payload);
  }
  function broadcastState() {
    relay({ type: "state", active: sessionActiveRef.current, ended: sessionEndedRef.current, ready: !!finishRef.current, allowed: finishRef.current ? allowedActions() : [] });
  }
  function broadcastTranscript(who, text) {
    relay({ type: "transcript", who, text });
  }

  function lvl() {
    return { "Very limited control": 0, "Basic control": 1, "Full control": 2 }[SRef.current.control];
  }
  function hot() { return SRef.current.intensity > 60; }
  function cool() { return SRef.current.intensity <= 40; }
  function t(f, m, i) { return hot() ? i : cool() ? f : m; }
  function allowedActions() {
    return Object.keys(phoneActions).filter((key) => {
      const a = phoneActions[key];
      return a.level <= lvl() && !SRef.current.hard.includes(a.limit);
    });
  }
  function chk() { if (abortedRef.current) throw "abort"; }

  function pushMessage(entry) {
    setMessages((m) => [...m, { id: uid(), ...entry }]);
  }

  async function say(text, who = "k", wait = 1700) {
    chk();
    if (who === "k" && wait !== 0) {
      const dotsId = uid();
      pushMessage({ id: dotsId, kind: "dots" });
      await sleep(wait + text.length * 12);
      setMessages((m) => m.filter((x) => x.id !== dotsId));
      chk();
    }
    pushMessage({ kind: "m", who, text });
    broadcastTranscript(who, text);
  }
  function sys(text) { pushMessage({ kind: "sys", text }); }
  async function card(html, wait = 1500) { chk(); await sleep(wait); chk(); pushMessage({ kind: "card", html }); }

  function ask(options, { multi = false, label = "", go = "Continue" } = {}) {
    return new Promise((resolve, reject) => {
      rejectRef.current = reject;
      setPicked([]);
      setTray({ kind: "ask", options, multi, label, go });
      trayResolveRef.current = (value) => {
        setTray(null);
        const txt = Array.isArray(value) ? (value.length ? value.join(", ") : "Nothing in particular") : value;
        say(txt, "u").then(() => resolve(value));
      };
    });
  }
  function sliderAsk(label, l, r) {
    return new Promise((resolve, reject) => {
      rejectRef.current = reject;
      setTray({ kind: "slider", label, l, r, value: 50 });
      trayResolveRef.current = (value) => {
        setTray(null);
        say(value < 34 ? "Fun" : value > 66 ? "Intense" : "Somewhere in between", "u").then(() => resolve(value));
      };
    });
  }
  function textAsk(label, placeholder) {
    return new Promise((resolve, reject) => {
      rejectRef.current = reject;
      setTray({ kind: "text", label, placeholder, value: "" });
      trayResolveRef.current = (value) => {
        setTray(null);
        const v = value.trim() || placeholder;
        say(v, "u").then(() => resolve(v));
      };
    });
  }

  function onOptionClick(opt, multiActive) {
    if (!multiActive) { trayResolveRef.current?.(opt); return; }
    setPicked((p) => (p.includes(opt) ? p.filter((x) => x !== opt) : [...p, opt]));
  }
  function onMultiGo() { trayResolveRef.current?.(picked); }
  function onSliderChange(v) { setTray((tr) => (tr ? { ...tr, value: v } : tr)); }
  function onSliderGo() { trayResolveRef.current?.(tray.value); }
  function onTextChange(v) { setTray((tr) => (tr ? { ...tr, value: v } : tr)); }
  function onTextGo() { trayResolveRef.current?.(tray?.value ?? ""); }

  function stopMusic() { setMusicTrack(null); }
  function playRandomMusic() {
    const choices = musicSelections.map((_, i) => i).filter((i) => i !== prevMusicRef.current);
    prevMusicRef.current = choices[Math.floor(Math.random() * choices.length)];
    const track = musicSelections[prevMusicRef.current];
    setMusicTrack(track);
    setScreen((s) => ({ ...s, detail: track.title }));
    if (!chatMinimized) setChatMinimized(true);
  }

  function updateScreen(title, detail, items = []) {
    setScreen((s) => ({ ...s, title, detail, items }));
  }

  function performAction(key, query) {
    if (!finishRef.current || abortedRef.current || !allowedActions().includes(key)) {
      relay({ type: "action-result", text: "That action is unavailable under the participant's terms." });
      return;
    }
    if (approvalPendingRef.current) {
      relay({ type: "action-result", text: "Waiting for the participant to answer the current request." });
      return;
    }
    const action = phoneActions[key];
    const execute = () => {
      if (key === "wallpaper") setScreen((s) => ({ ...s, wallpaper: !s.wallpaper }));
      let items = action.items;
      if (key === "instagram") {
        items = action.items.map((_, i) => action.items[(i + feedOffsetRef.current) % action.items.length]);
        feedOffsetRef.current = (feedOffsetRef.current + 1) % items.length;
      }
      updateScreen(action.title, key === "search" ? "Search query: " + query : action.detail, items);
      if (key === "music") playRandomMusic();
      accessedRef.current.add(action.area);
      sys("Phone activity · " + action.title);
      relay({ type: "action-result", text: action.title + " · shown on the participant's phone." });
    };
    if (!SRef.current.soft.includes(action.limit)) { execute(); return; }
    approvalPendingRef.current = true;
    relay({ type: "action-result", text: "Waiting for participant approval." });
    setApproval({ label: action.label.toLowerCase(), execute });
    if (chatMinimized) setChatMinimized(false);
  }
  function resolveApproval(allow) {
    if (!approvalPendingRef.current) return;
    approvalPendingRef.current = false;
    const a = approval;
    setApproval(null);
    if (allow) a?.execute();
    else relay({ type: "action-result", text: "The participant declined the request." });
  }

  async function run() {
    try {
      setStatusText("online · identity hidden");
      await say("Hello.");
      await say("You asked to be kidnapped. Bold.");
      await ask(["What is this?"]);
      await say("A fun experience. That is not what you think it is.");
      await say("We question cyber security. And how easily it is exploited.");
      await say("Do you know that we are watching and controlling everything?");
      await ask(["Wait, what?", "Tell me more"]);
      await say("Soon. First: your terms. A person is on this end, and I stay hidden. You can end this whenever you like.");
      sys("Setting your terms");
      SRef.current.intensity = await sliderAsk("How intense should this be?", "Fun", "Intense");
      await say(t("Gentle. Noted.", "Balanced. Noted.", "Intense. Noted. I won't go easy."));
      SRef.current.pref = await ask(["Female voice", "Male voice", "No preference"], { label: "Operator preference" });
      await say("A hidden operator, matched to your request.");
      SRef.current.control = await ask(["Very limited control", "Basic control", "Full control"], { label: "How much control of your phone are you willing to lose?" });
      await say({ 0: "Screen view and this chat. Nothing else.", 1: "Screen view, wallpaper and ringtone.", 2: "Screen view and the simulated phone controls, within your limits." }[lvl()]);
      SRef.current.hard = await ask(HARD_LIMIT_OPTIONS, { multi: true, label: "Hard limits: what is OFF LIMITS, never touched?", go: "Lock these" });
      const rest = HARD_LIMIT_OPTIONS.filter((x) => !SRef.current.hard.includes(x));
      if (rest.length) SRef.current.soft = await ask(rest, { multi: true, label: "Soft limits: which of these should I ask about first?", go: "Ask me first" });
      SRef.current.time = await ask(["15 minutes", "1 hour", "24 hours"], { label: "Time period (compressed in this demo)" });
      SRef.current.safeword = await textAsk("Choose a safeword. Press the Safeword button at any time to stop.", "pineapple");
      await card(`<h4>Consent summary</h4><div class="row"><span>Control</span><span>${SRef.current.control}</span></div><div class="row"><span>Hard limits</span><span>${SRef.current.hard.join(", ") || "none"}</span></div><div class="row"><span>Ask first</span><span>${SRef.current.soft.join(", ") || "none"}</span></div><div class="row"><span>Duration</span><span>${SRef.current.time}</span></div><div class="row"><span>Safeword</span><span>${SRef.current.safeword.replaceAll("&", "&amp;").replaceAll("<", "&lt;")}</span></div>`);
      setSafeVisible(true);
      await ask(["I consent. Start."], { label: "Review and confirm" });
      sys("Step: we already know you");
      await say("Don't tell me anything about yourself. I already know.");
      await card(`<h4>What we found before you finished typing</h4><div class="row"><span>Handle</span><span>@yourname (3 platforms)</span></div><div class="row"><span>Usual route</span><span>home → work, weekdays, 08:40</span></div><div class="row"><span>Most active</span><span>after 23:00</span></div><div class="row"><span>Camera roll</span><span>2,000+ photos</span></div><div class="row"><span>Apps installed</span><span>61, 14 with location</span></div><div class="sim">Simulated data for this prototype. A real run would use only what you permitted.</div>`, 1200);
      await say("You didn't tell us any of this. You gave it away.");
      await ask(["Okay, that's unsettling"]);
      sys("The operator can now initiate phone actions within your limits.");
      setStatusText("session live");
      updateScreen("Session in progress", "Waiting for the operator's first action.");
      await new Promise((resolve, reject) => {
        finishRef.current = resolve;
        rejectRef.current = reject;
        broadcastState();
      });
      await release(false);
    } catch (x) {
      if (x === "abort") { setTray(null); await release(true); }
      else throw x;
    }
  }

  async function release(viaSafe) {
    stopMusic();
    abortedRef.current = false;
    setSafeVisible(false);
    finishRef.current = null;
    approvalPendingRef.current = false;
    setTray(null);
    setApproval(null);
    sessionEndedRef.current = true;
    setReplyEnabled(false);
    broadcastState();
    setScreen((s) => ({ ...s, wallpaper: false }));
    updateScreen("Control returned", "The simulated session has ended.");
    setStatusText("control returned");
    if (viaSafe) await say("Safeword received.");
    await say(viaSafe ? "Stopping immediately. Control returned." : "Time's up. Control returned. You're free.");
    sys("Debrief");
    const acc = [...accessedRef.current];
    await card(`<h4>What was accessed</h4><ul>${acc.map((a) => `<li>${a}</li>`).join("")}</ul><div class="sim">Never touched: ${SRef.current.hard.join(", ") || "nothing was marked off limits"}</div>`);
    await card(`<h4>What happens now</h4>The permissions you tapped through at the start are how real remote-access scams begin. To close the door:<ul><li>Remove remote control and screen sharing in Settings</li><li>Review which apps can see your location and photos</li><li>Turn on two-factor authentication</li><li>Never install remote access tools for someone who calls you</li></ul>`, 1200);
    const n = await ask(["Delete the app", "Contact details"]);
    if (n === "Contact details") {
      await card(`<h4>Contact</h4>support@kidnap-app.example<br>Support line, 24/7 (placeholder)`);
      await ask(["Delete the app"]);
    }
    await say("Deleted. I hope the data is, too.", "k", 600);
    setTray({ kind: "restart" });
  }

  function onSafeword() {
    abortedRef.current = true;
    rejectRef.current?.("abort");
  }
  function onEnter() { setStage("perm"); }
  function onAllow() {
    setStage("live");
    sessionActiveRef.current = true;
    setReplyEnabled(true);
    broadcastState();
    run();
  }
  function onReplySubmit(e) {
    e.preventDefault();
    const msg = replyValue.trim();
    if (!msg || !sessionActiveRef.current || sessionEndedRef.current || abortedRef.current) return;
    setReplyValue("");
    say(msg, "u");
  }
  function copyLink() {
    navigator.clipboard?.writeText(consoleUrl).catch(() => window.prompt("Operator link", consoleUrl));
  }

  return (
    <div id="participantRoot">
      <header className="stream-header">
        <div>
          <h1>Kidnap 2026</h1>
          <p>Phone chat overlay · operator-controlled simulation</p>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <a className="console-opener" href={`/session/${code}/operator`} target="_blank" rel="noopener noreferrer">Operator link ↗</a>
          <button className="console-opener" onClick={copyLink} type="button">Copy operator link</button>
        </div>
      </header>

      <main className="stream-layout">
        <section className="screen-stage" aria-labelledby="screenLabel">
          <div className="stage-bar"><strong id="screenLabel">Participant phone</strong><span>Simulated screen · session {code}</span></div>
          <div className="stage-view">
            <div className="phone">
              {(stage === "splash" || stage === "perm") && (
                <section id="splash">
                  <h1>Welcome</h1>
                  <svg viewBox="0 0 170 170" aria-label="Anonymous hooded figure" role="img">
                    <path d="M85 12c-31 0-51 22-51 53 0 14 4 25 11 33-23 8-36 27-38 58h156c-2-31-15-50-38-58 7-8 11-19 11-33 0-31-20-53-51-53z" fill="none" stroke="#15171a" strokeWidth="2.5" />
                    <ellipse cx="85" cy="68" rx="27" ry="35" fill="#1c0a08" stroke="#15171a" strokeWidth="1.5" />
                  </svg>
                  <div><div className="small" style={{ marginBottom: 10 }}>Kidnap Me</div><button className="cta" onClick={onEnter}>Now!</button></div>
                  <div className="small">18+ · Prototype · all data shown is simulated</div>
                </section>
              )}

              {stage === "live" && (
                <section id="screenHome" className={screen.wallpaper ? "wallpaper" : ""} aria-label="Simulated phone screen">
                  <div id="screenClock" className="screen-clock" aria-hidden="true">{clock}</div>
                  <div className="screen-event" aria-live="polite">
                    <strong id="screenTitle">{screen.title}</strong>
                    <p id="screenDetail">{screen.detail}</p>
                    {screen.items.length > 0 && (
                      <div id="screenPreview">
                        {screen.items.map((it, i) => <div key={i} className="preview-item">{it}</div>)}
                      </div>
                    )}
                    {musicTrack && (
                      <div id="musicPlayer">
                        <iframe
                          title={musicTrack.title}
                          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                          referrerPolicy="strict-origin-when-cross-origin"
                          src={`https://www.youtube.com/embed/${musicTrack.id}?autoplay=1&playsinline=1`}
                        />
                        <p>Tap Play if needed. If the embedded player is unavailable, <a href={`https://www.youtube.com/watch?v=${musicTrack.id}`} target="_blank" rel="noopener noreferrer">play on YouTube</a></p>
                        <button id="musicStop" onClick={stopMusic}>Stop music</button>
                      </div>
                    )}
                  </div>
                </section>
              )}

              {stage === "live" && (
                <section id="chat" className={chatMinimized ? "minimized" : ""} aria-label="Live chat">
                  <div className="top">
                    <div className="av" aria-hidden="true">?</div>
                    <div className="who"><b>Live chat</b><span id="status">{statusText}</span></div>
                    {safeVisible && <button id="safe" onClick={onSafeword}>Safeword</button>}
                    <button id="chatToggle" type="button" aria-expanded={!chatMinimized} onClick={() => setChatMinimized((v) => !v)}>
                      {chatMinimized ? "Show live chat" : "Minimize chat"}
                    </button>
                  </div>
                  <div id="log" ref={logRef} role="log" aria-label="Messages">
                    {messages.map((m) => {
                      if (m.kind === "dots") return <div key={m.id} className="dots">•••</div>;
                      if (m.kind === "sys") return <div key={m.id} className="sys">{m.text}</div>;
                      if (m.kind === "card") return <div key={m.id} className="card" dangerouslySetInnerHTML={{ __html: m.html }} />;
                      return <div key={m.id} className={"m " + m.who}>{m.text}</div>;
                    })}
                  </div>
                  <div id="tray">
                    {tray?.kind === "ask" && (
                      <>
                        {tray.label && <div className="q">{tray.label}</div>}
                        <div className="opts">
                          {tray.options.map((o) => (
                            <button key={o} className={"opt" + (tray.multi && picked.includes(o) ? " sel" : "")} onClick={() => onOptionClick(o, tray.multi)}>{o}</button>
                          ))}
                          {tray.multi && <button className="opt go" onClick={onMultiGo}>{tray.go}</button>}
                        </div>
                      </>
                    )}
                    {tray?.kind === "slider" && (
                      <>
                        <div className="q">{tray.label}</div>
                        <input type="range" min="0" max="100" value={tray.value} aria-label={tray.label} onChange={(e) => onSliderChange(+e.target.value)} />
                        <div className="ends"><span>{tray.l}</span><span>{tray.r}</span></div>
                        <button className="opt go" onClick={onSliderGo}>Set</button>
                      </>
                    )}
                    {tray?.kind === "text" && (
                      <>
                        <div className="q">{tray.label}</div>
                        <div className="txt">
                          <input placeholder={tray.placeholder} aria-label={tray.label} value={tray.value} onChange={(e) => onTextChange(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") onTextGo(); }} autoFocus />
                          <button className="opt go" onClick={onTextGo}>Send</button>
                        </div>
                      </>
                    )}
                    {tray?.kind === "restart" && (
                      <button className="opt go" onClick={() => location.reload()}>Restart prototype</button>
                    )}
                    {approval && (
                      <>
                        <div className="q">The operator requests permission to: {approval.label}.</div>
                        <div className="opts">
                          <button className="opt" onClick={() => resolveApproval(true)}>Allow once</button>
                          <button className="opt" onClick={() => resolveApproval(false)}>Decline</button>
                        </div>
                      </>
                    )}
                  </div>
                  <form id="reply" className="txt" onSubmit={onReplySubmit}>
                    <input id="replyInput" aria-label="Your message" placeholder="Type a message…" disabled={!replyEnabled} value={replyValue} onChange={(e) => setReplyValue(e.target.value)} />
                    <button className="opt go" disabled={!replyEnabled}>Send</button>
                  </form>
                </section>
              )}

              {stage === "perm" && (
                <div id="perm">
                  <div>
                    <h3>Start the simulation?</h3>
                    <p>The phone panel shows staged activity alongside the chat. Any screen viewing or remote control in the story is simulated.</p>
                    <button className="cta" style={{ transform: "none" }} onClick={onAllow}>Start</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>

      <div id="networkStatus" role="status">{netStatus}</div>
    </div>
  );
}
