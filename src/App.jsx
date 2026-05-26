import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence, LayoutGroup } from "framer-motion";

// ─── SOURCE CODE (23 lines) ──────────────────────────────────────────────────

const CODE = [
  { n: 1, text: 'console.log("start")' },
  { n: 2, text: "" },
  { n: 3, text: "setTimeout(() => {" },
  { n: 4, text: '  console.log("timeout 1")' },
  { n: 5, text: "  Promise.resolve().then(() => {" },
  { n: 6, text: '    console.log("inner promise")' },
  { n: 7, text: "  })" },
  { n: 8, text: "}, 0)" },
  { n: 9, text: "" },
  { n: 10, text: "Promise.resolve()" },
  { n: 11, text: "  .then(() => {" },
  { n: 12, text: '    console.log("promise 1")' },
  { n: 13, text: '    return "chained"' },
  { n: 14, text: "  })" },
  { n: 15, text: "  .then(val => {" },
  { n: 16, text: '    console.log("promise 2:", val)' },
  { n: 17, text: "  })" },
  { n: 18, text: "" },
  { n: 19, text: "setTimeout(() => {" },
  { n: 20, text: '  console.log("timeout 2")' },
  { n: 21, text: "}, 0)" },
  { n: 22, text: "" },
  { n: 23, text: 'console.log("end")' },
];

// ─── PHASE LABELS ───────────────────────────────────────────────────────────

const PHASE = {
  sync: {
    label: "Synchronous",
    cls: "bg-yellow-500/20 text-yellow-300 border-yellow-500/40",
  },
  microtask: {
    label: "Microtask Phase",
    cls: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
  },
  macrotask: {
    label: "Macrotask Phase",
    cls: "bg-orange-500/20 text-orange-300 border-orange-500/40",
  },
  done: {
    label: "Complete",
    cls: "bg-gray-700/30 text-gray-300 border-gray-600/40",
  },
};

// ─── ANIMATION STEPS ────────────────────────────────────────────────────────
// cs=Call Stack  wa=Web APIs  mq=Microtask Queue  tq=Task Queue
// Each token: { id: unique, label: display string }

const STEPS = [
  {
    info: "Script starts. The Call Stack, queues, and Web APIs are all empty. JS will execute every synchronous line before touching any queue.",
    phase: "sync",
    hl: [],
    cs: [],
    wa: [],
    mq: [],
    tq: [],
    out: [],
    loop: false,
  },
  {
    info: 'console.log("start") is pushed to the Call Stack, executes immediately, prints "start", and pops off. Pure sync — nothing queued yet.',
    phase: "sync",
    hl: [1],
    cs: [{ id: "ls", label: 'log("start")' }],
    wa: [],
    mq: [],
    tq: [],
    out: ["start"],
    loop: false,
  },
  {
    info: "setTimeout #1 is called. JS hands the callback to Web APIs — the browser manages the 0ms timer independently. The Call Stack is free to keep running.",
    phase: "sync",
    hl: [3, 4, 5, 6, 7, 8],
    cs: [],
    wa: [{ id: "w1", label: "Timer 1 ⏱ 0ms" }],
    mq: [],
    tq: [],
    out: ["start"],
    loop: false,
  },
  {
    info: "Promise.resolve() is already resolved. So .then(cb1) immediately queues cb1 in the Microtask Queue. The second .then(cb2) is registered but cb2 is NOT queued yet — it waits until cb1 returns a value.",
    phase: "sync",
    hl: [10, 11, 12, 13, 14, 15, 16, 17],
    cs: [],
    wa: [{ id: "w1", label: "Timer 1 ⏱ 0ms" }],
    mq: [{ id: "cb1", label: '() => log("promise 1")' }],
    tq: [],
    out: ["start"],
    loop: false,
  },
  {
    info: "setTimeout #2 is called. Another callback handed off to Web APIs for a second 0ms timer. Two timers now running in the background.",
    phase: "sync",
    hl: [19, 20, 21],
    cs: [],
    wa: [
      { id: "w1", label: "Timer 1 ⏱ 0ms" },
      { id: "w2", label: "Timer 2 ⏱ 0ms" },
    ],
    mq: [{ id: "cb1", label: '() => log("promise 1")' }],
    tq: [],
    out: ["start"],
    loop: false,
  },
  {
    info: 'console.log("end") runs. All synchronous code is done! Notice: "end" printed before any Promise or setTimeout result — sync code always runs to completion first.',
    phase: "sync",
    hl: [23],
    cs: [{ id: "le", label: 'log("end")' }],
    wa: [
      { id: "w1", label: "Timer 1 ⏱ 0ms" },
      { id: "w2", label: "Timer 2 ⏱ 0ms" },
    ],
    mq: [{ id: "cb1", label: '() => log("promise 1")' }],
    tq: [],
    out: ["start", "end"],
    loop: false,
  },
  {
    info: "Both 0ms timers fire. Their callbacks join the Task Queue (macrotask queue). The Call Stack is empty — the Event Loop activates!",
    phase: "microtask",
    hl: [],
    cs: [],
    wa: [],
    mq: [{ id: "cb1", label: '() => log("promise 1")' }],
    tq: [
      { id: "t1", label: "timeout 1 callback" },
      { id: "t2", label: "timeout 2 callback" },
    ],
    out: ["start", "end"],
    loop: true,
  },
  {
    info: "Event Loop fires! Rule #1: Microtask Queue is ALWAYS checked before Task Queue. cb1 moves to the Call Stack. The two timeout callbacks wait.",
    phase: "microtask",
    hl: [11, 12, 13, 14],
    cs: [{ id: "cb1", label: '() => log("promise 1")' }],
    wa: [],
    mq: [],
    tq: [
      { id: "t1", label: "timeout 1 callback" },
      { id: "t2", label: "timeout 2 callback" },
    ],
    out: ["start", "end"],
    loop: true,
  },
  {
    info: 'cb1 runs — prints "promise 1". It returns "chained". That return value resolves the next Promise in the chain, so cb2 is NOW added to the Microtask Queue.',
    phase: "microtask",
    hl: [12, 13],
    cs: [
      { id: "cb1", label: '() => log("promise 1")' },
      { id: "lp1", label: 'log("promise 1")' },
    ],
    wa: [],
    mq: [{ id: "cb2", label: 'val => log("promise 2:", val)' }],
    tq: [
      { id: "t1", label: "timeout 1 callback" },
      { id: "t2", label: "timeout 2 callback" },
    ],
    out: ["start", "end", "promise 1"],
    loop: true,
  },
  {
    info: "cb1 completes. Rule #2: the Event Loop drains ALL microtasks before any macrotask. There's still cb2 in the queue — it moves to Call Stack next.",
    phase: "microtask",
    hl: [15, 16, 17],
    cs: [{ id: "cb2", label: 'val => log("promise 2:", val)' }],
    wa: [],
    mq: [],
    tq: [
      { id: "t1", label: "timeout 1 callback" },
      { id: "t2", label: "timeout 2 callback" },
    ],
    out: ["start", "end", "promise 1"],
    loop: true,
  },
  {
    info: 'cb2 runs with val = "chained" (the value returned by cb1). Prints "promise 2: chained". This is how .then() chaining passes data down the chain.',
    phase: "microtask",
    hl: [16],
    cs: [
      { id: "cb2", label: 'val => log("promise 2:", val)' },
      { id: "lp2", label: 'log("promise 2:", "chained")' },
    ],
    wa: [],
    mq: [],
    tq: [
      { id: "t1", label: "timeout 1 callback" },
      { id: "t2", label: "timeout 2 callback" },
    ],
    out: ["start", "end", "promise 1", "promise 2: chained"],
    loop: true,
  },
  {
    info: "Microtask Queue is exhausted. Event Loop finally picks the first macrotask — timeout 1 callback moves to the Call Stack.",
    phase: "macrotask",
    hl: [3, 4, 5, 6, 7, 8],
    cs: [{ id: "t1", label: "timeout 1 callback" }],
    wa: [],
    mq: [],
    tq: [{ id: "t2", label: "timeout 2 callback" }],
    out: ["start", "end", "promise 1", "promise 2: chained"],
    loop: true,
  },
  {
    info: 'Inside timeout 1: console.log("timeout 1") prints. Then it calls Promise.resolve().then(innerCb) — innerCb is immediately queued in the Microtask Queue while the macrotask is still running!',
    phase: "macrotask",
    hl: [4, 5, 6, 7],
    cs: [
      { id: "t1", label: "timeout 1 callback" },
      { id: "lt1", label: 'log("timeout 1")' },
    ],
    wa: [],
    mq: [{ id: "ic", label: '() => log("inner promise")' }],
    tq: [{ id: "t2", label: "timeout 2 callback" }],
    out: ["start", "end", "promise 1", "promise 2: chained", "timeout 1"],
    loop: true,
    insight: "🔑 Promise spawned inside a macrotask!",
  },
  {
    info: "🔑 KEY INSIGHT: timeout 1 callback finishes. Before the Event Loop picks the next macrotask (timeout 2), it checks the Microtask Queue first — and finds innerCb! Microtasks always win.",
    phase: "macrotask",
    hl: [5, 6, 7],
    cs: [{ id: "ic", label: '() => log("inner promise")' }],
    wa: [],
    mq: [],
    tq: [{ id: "t2", label: "timeout 2 callback" }],
    out: ["start", "end", "promise 1", "promise 2: chained", "timeout 1"],
    loop: true,
    insight: "🔑 Microtask beats the next macrotask!",
  },
  {
    info: 'innerCb runs and prints "inner promise". Even though this Promise was created inside a macrotask, it still runs as a microtask — higher priority than the waiting timeout 2.',
    phase: "macrotask",
    hl: [6],
    cs: [
      { id: "ic", label: '() => log("inner promise")' },
      { id: "lip", label: 'log("inner promise")' },
    ],
    wa: [],
    mq: [],
    tq: [{ id: "t2", label: "timeout 2 callback" }],
    out: [
      "start",
      "end",
      "promise 1",
      "promise 2: chained",
      "timeout 1",
      "inner promise",
    ],
    loop: true,
  },
  {
    info: "Microtask Queue empty again. Event Loop picks the last macrotask — timeout 2 callback moves to Call Stack.",
    phase: "macrotask",
    hl: [19, 20, 21],
    cs: [{ id: "t2", label: "timeout 2 callback" }],
    wa: [],
    mq: [],
    tq: [],
    out: [
      "start",
      "end",
      "promise 1",
      "promise 2: chained",
      "timeout 1",
      "inner promise",
    ],
    loop: true,
  },
  {
    info: 'timeout 2 callback runs. console.log("timeout 2") prints the final output. Everything is done!',
    phase: "macrotask",
    hl: [20],
    cs: [
      { id: "t2", label: "timeout 2 callback" },
      { id: "lt2", label: 'log("timeout 2")' },
    ],
    wa: [],
    mq: [],
    tq: [],
    out: [
      "start",
      "end",
      "promise 1",
      "promise 2: chained",
      "timeout 1",
      "inner promise",
      "timeout 2",
    ],
    loop: true,
  },
  {
    info: "✅ Complete! The output order reveals the 3 rules: (1) sync runs first, (2) microtasks drain completely before any macrotask, (3) microtasks spawned inside a macrotask run before the next macrotask.",
    phase: "done",
    hl: [],
    cs: [],
    wa: [],
    mq: [],
    tq: [],
    out: [
      "start",
      "end",
      "promise 1",
      "promise 2: chained",
      "timeout 1",
      "inner promise",
      "timeout 2",
    ],
    loop: false,
  },
];

// ─── TOKENIZER ──────────────────────────────────────────────────────────────

const TOK_RULES = [
  [/^("(?:[^"\\]|\\.)*")/, "str"],
  [/^(\b(?:return|Promise|resolve|then|setTimeout|console|log)\b)/, "kw"],
  [/^(=>)/, "arrow"],
  [/^([{}()])/, "brk"],
  [/^(\s+)/, "ws"],
  [/^(.)/, "plain"],
];

function tokenize(text) {
  if (!text || !text.trim()) return [{ v: " ", t: "ws" }];
  const out = [];
  let s = text;
  while (s.length) {
    for (const [re, type] of TOK_RULES) {
      const m = s.match(re);
      if (m) {
        const prev = out[out.length - 1];
        if (prev && prev.t === type && (type === "ws" || type === "plain")) {
          prev.v += m[1];
        } else {
          out.push({ v: m[1], t: type });
        }
        s = s.slice(m[1].length);
        break;
      }
    }
  }
  return out;
}

const TOK_CLS = {
  str: "text-emerald-400",
  kw: "text-sky-400",
  arrow: "text-purple-400",
  brk: "text-yellow-300",
  ws: "",
  plain: "text-gray-300",
};

// ─── GRADIENT BORDER HELPER ─────────────────────────────────────────────────
// Creates the "gradient border" effect: inner bg + gradient as border-image

const BG = "#0d1117";

function gb(gradient) {
  return {
    background: `linear-gradient(${BG}, ${BG}) padding-box, ${gradient} border-box`,
    border: "2px solid transparent",
  };
}

const GRAD = {
  cs: "linear-gradient(135deg, #ff2d78 0%, #ff5c35 100%)",
  wa: "linear-gradient(135deg, #a855f7 0%, #3b82f6 100%)",
  el: "linear-gradient(135deg, #06b6d4 0%, #3b82f6 100%)",
  tq: "linear-gradient(135deg, #f43f5e 0%, #f97316 100%)",
  mq: "linear-gradient(135deg, #10b981 0%, #06b6d4 100%)",
};

// ─── QUEUE TOKEN (animates between boxes via layoutId) ───────────────────────

function QueueToken({ id, label, textColor, borderColor }) {
  return (
    <motion.div
      layoutId={id}
      layout="position"
      initial={{ opacity: 0, scale: 0.82 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.82 }}
      transition={{
        layout: { type: "spring", stiffness: 340, damping: 30 },
        opacity: { duration: 0.16 },
        scale: { duration: 0.16 },
      }}
      style={{
        background: `linear-gradient(${BG}, ${BG}) padding-box, ${borderColor} border-box`,
        border: "1.5px solid transparent",
      }}
      className={`${textColor} text-[11px] font-mono px-3 py-1.5 rounded-lg mb-1.5 last:mb-0 shadow-lg text-center leading-snug`}
    >
      {label}
    </motion.div>
  );
}

// ─── BOX PANEL ──────────────────────────────────────────────────────────────

function BoxTitle({ label }) {
  return (
    <div className="flex justify-center mb-3">
      <span
        className="text-[11px] font-semibold px-4 py-1 rounded-lg text-white/85 tracking-wide"
        style={{
          background: "rgba(255,255,255,0.07)",
          border: "1px solid rgba(255,255,255,0.1)",
        }}
      >
        {label}
      </span>
    </div>
  );
}

function Panel({ title, gradient, tokenTextColor, tokenBorder, items }) {
  return (
    <div style={gb(gradient)} className="rounded-2xl p-4 flex flex-col h-full">
      <BoxTitle label={title} />
      <div className="flex flex-col flex-1">
        <AnimatePresence mode="sync">
          {items.map((item) => (
            <QueueToken
              key={item.id}
              id={item.id}
              label={item.label}
              textColor={tokenTextColor}
              borderColor={tokenBorder}
            />
          ))}
        </AnimatePresence>
        {items.length === 0 && (
          <div className="flex-1 flex items-center justify-center">
            <span className="text-gray-700 text-[10px] font-mono italic">
              empty
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── WEB APIs PANEL (shows static browser API chips) ────────────────────────

const STATIC_APIS = [
  "fetch",
  "setTimeout",
  "URL",
  "localStorage",
  "sessionStorage",
  "HTMLDivElement",
  "document",
  "indexedDB",
  "XMLHttpRequest",
];

function WebAPIsPanel({ items }) {
  return (
    <div style={gb(GRAD.wa)} className="rounded-2xl p-4 flex flex-col h-full">
      <BoxTitle label="Web APIs" />

      <AnimatePresence mode="wait">
        {items.length === 0 ? (
          /* Placeholder chips — shown only when idle */
          <motion.div
            key="placeholder"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="flex flex-wrap gap-1"
          >
            {STATIC_APIS.map((api) => (
              <span
                key={api}
                className="text-[10px] font-mono px-2 py-0.5 rounded-md"
                style={{
                  background: "rgba(139,92,246,0.12)",
                  border: "1px solid rgba(139,92,246,0.25)",
                  color: "rgba(196,181,253,0.65)",
                }}
              >
                {api}
              </span>
            ))}
            <span className="text-[10px] text-gray-700 font-mono self-center pl-1">
              Many more...
            </span>
          </motion.div>
        ) : (
          /* Active timer items — replace placeholder */
          <motion.div
            key="active"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="flex flex-col"
          >
            <AnimatePresence mode="sync">
              {items.map((item) => (
                <QueueToken
                  key={item.id}
                  id={item.id}
                  label={item.label}
                  textColor="text-violet-200"
                  borderColor={GRAD.wa}
                />
              ))}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── EVENT LOOP BOX ─────────────────────────────────────────────────────────

function EventLoopBox({ active }) {
  return (
    <div
      style={gb(GRAD.el)}
      className="rounded-2xl p-4 flex flex-col items-center justify-center gap-2 h-full"
    >
      <BoxTitle label="Event Loop" />

      {/* Spinning arrows icon */}
      <motion.div
        animate={active ? { rotate: 360 } : { rotate: 0 }}
        transition={
          active
            ? { repeat: Infinity, duration: 1.3, ease: "linear" }
            : { duration: 0.4 }
        }
        className="relative w-10 h-10"
      >
        <svg viewBox="0 0 40 40" fill="none" className="w-full h-full">
          <path
            d="M20 6 A14 14 0 1 1 6 20"
            stroke="url(#elGrad)"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path d="M6 20 L2 14 L10 14 Z" fill="url(#elGrad)" />
          <defs>
            <linearGradient id="elGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#06b6d4" />
              <stop offset="100%" stopColor="#3b82f6" />
            </linearGradient>
          </defs>
        </svg>
      </motion.div>

      <motion.span
        animate={{ opacity: active ? 1 : 0.2 }}
        className="text-[10px] font-mono text-cyan-400"
      >
        {active ? "running" : "waiting..."}
      </motion.span>
    </div>
  );
}

// ─── CODE PANEL ─────────────────────────────────────────────────────────────

function CodePanel({ hl }) {
  return (
    <div
      style={{
        background: `linear-gradient(${BG}, ${BG}) padding-box, linear-gradient(135deg,#334155,#1e293b) border-box`,
        border: "2px solid transparent",
      }}
      className="rounded-2xl overflow-hidden flex flex-col h-full"
    >
      {/* Title bar */}
      <div className="flex items-center gap-2 px-4 py-2.5 border-b border-white/5">
        <span className="w-3 h-3 rounded-full bg-red-500/80" />
        <span className="w-3 h-3 rounded-full bg-yellow-500/80" />
        <span className="w-3 h-3 rounded-full bg-green-500/80" />
        <span className="ml-2 text-xs text-gray-500 font-mono">script.js</span>
      </div>

      <div className="px-3 py-2 flex-1 overflow-hidden">
        {CODE.map(({ n, text }) => {
          const isHl = hl.includes(n);
          return (
            <motion.div
              key={n}
              animate={{
                backgroundColor: isHl
                  ? "rgba(250,204,21,0.10)"
                  : "rgba(0,0,0,0)",
                borderLeftColor: isHl ? "rgb(250,204,21)" : "rgba(0,0,0,0)",
              }}
              transition={{ duration: 0.22 }}
              className="flex items-center gap-3 px-2 py-px rounded border-l-2"
            >
              <span className="text-gray-700 select-none font-mono text-[11px] w-5 text-right shrink-0">
                {n}
              </span>
              <span className="font-mono text-[12px] whitespace-pre leading-normal">
                {tokenize(text).map((tok, i) => (
                  <span key={i} className={TOK_CLS[tok.t] || "text-gray-300"}>
                    {tok.v}
                  </span>
                ))}
              </span>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

// ─── CONSOLE OUTPUT ─────────────────────────────────────────────────────────

const LINE_COLORS = {
  start: "text-gray-300",
  end: "text-gray-300",
  "promise 1": "text-emerald-400",
  "promise 2: chained": "text-emerald-300",
  "timeout 1": "text-orange-400",
  "inner promise": "text-violet-400",
  "timeout 2": "text-orange-300",
};

function ConsoleOutput({ lines, prevLen }) {
  return (
    <div
      style={{
        background: `linear-gradient(${BG}, ${BG}) padding-box, linear-gradient(135deg,#14532d,#065f46) border-box`,
        border: "2px solid transparent",
      }}
      className="rounded-2xl overflow-hidden flex flex-col h-60"
    >
      <div className="flex items-center gap-2 px-4 py-2.5 border-b border-white/5 shrink-0">
        <motion.span
          animate={{ opacity: lines.length > 0 ? 1 : 0.25 }}
          className="w-2 h-2 rounded-full bg-emerald-400"
        />
        <span className="text-sm font-semibold text-emerald-300">
          Console Output
        </span>
        {lines.length > 0 && (
          <span className="ml-auto text-[10px] text-gray-600 font-mono">
            {lines.length} / 7
          </span>
        )}
      </div>
      <div className="p-4 font-mono text-[13px] space-y-1 overflow-y-auto flex-1">
        {lines.length === 0 ? (
          <span className="text-gray-700 italic text-xs">// no output yet</span>
        ) : (
          lines.map((line, i) => {
            const isNew = i >= prevLen;
            return (
              <motion.div
                key={`${line}-${i}`}
                initial={
                  isNew
                    ? {
                        opacity: 0,
                        x: -10,
                        backgroundColor: "rgba(16,185,129,0.12)",
                      }
                    : false
                }
                animate={{ opacity: 1, x: 0, backgroundColor: "rgba(0,0,0,0)" }}
                transition={{ duration: 0.28 }}
                className="flex gap-3 items-center rounded px-1"
              >
                <span className="text-gray-600 shrink-0 select-none text-xs">
                  {i + 1}.
                </span>
                <span className="text-gray-500 shrink-0">&gt;</span>
                <span className={LINE_COLORS[line] || "text-gray-300"}>
                  {line}
                </span>
                {isNew && (
                  <motion.span
                    initial={{ opacity: 1 }}
                    animate={{ opacity: 0 }}
                    transition={{ delay: 1, duration: 0.4 }}
                    className="ml-auto text-[9px] text-emerald-700"
                  >
                    ● new
                  </motion.span>
                )}
              </motion.div>
            );
          })
        )}
      </div>
    </div>
  );
}

// ─── APP ────────────────────────────────────────────────────────────────────

export default function App() {
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);

  const step = STEPS[idx];
  const prevStep = STEPS[Math.max(0, idx - 1)];
  const total = STEPS.length;
  const next = useCallback(
    () => setIdx((i) => Math.min(i + 1, total - 1)),
    [total],
  );
  const prev = useCallback(() => setIdx((i) => Math.max(i - 1, 0)), []);
  const reset = useCallback(() => {
    setIdx(0);
    setPlaying(false);
  }, []);

  useEffect(() => {
    if (!playing) return;
    if (idx >= total - 1) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(next, 1800);
    return () => clearTimeout(t);
  }, [playing, idx, next, total]);

  return (
    <div
      className="min-h-screen text-white p-5 select-none"
      style={{ background: BG }}
    >
      <div className="max-w-300 mx-auto space-y-4">
        {/* Header */}
        <div className="flex items-center gap-3">
          <span className="bg-yellow-400 text-gray-900 font-black text-sm px-2 py-2 rounded">
            JS
          </span>
          <h1 className="text-xl font-bold tracking-tight">
            JavaScript Event Loop Visualizer
          </h1>
          <span
            className="ml-auto text-[11px] text-gray-600 font-mono px-3 py-1 rounded-full"
            style={{
              background: "rgba(255,255,255,0.04)",
              border: "1px solid rgba(255,255,255,0.07)",
            }}
          >
            complex example · {total} steps
          </span>
        </div>

        {/* Main grid — fixed height so both columns are identical */}
        <div className="grid grid-cols-2 gap-4" style={{ height: 580 }}>
          {/* ── LEFT: Visualization + Console ── */}
          <LayoutGroup id="viz">
            <div className="flex flex-col gap-3 h-full">
              {/* Row 1: Call Stack | Web APIs — fixed height */}
              <div
                className="grid grid-cols-2 gap-3 shrink-0"
                style={{ height: 155 }}
              >
                <Panel
                  title="Call Stack"
                  gradient={GRAD.cs}
                  tokenTextColor="text-rose-200"
                  tokenBorder={GRAD.cs}
                  items={step.cs}
                />
                <WebAPIsPanel items={step.wa} />
              </div>

              {/* Row 2: Event Loop | Task Queue — fixed height */}
              <div
                className="grid grid-cols-[130px_1fr] mt-4 gap-3 shrink-0"
                style={{ height: 130 }}
              >
                <EventLoopBox active={step.loop} />
                <Panel
                  title="Task Queue"
                  gradient={GRAD.tq}
                  tokenTextColor="text-orange-200"
                  tokenBorder={GRAD.tq}
                  items={step.tq}
                />
              </div>

              {/* Row 3: Microtask Queue — fixed height */}
              <div
                className="shrink-0 overflow-hidden mt-8"
                style={{ height: 110 }}
              >
                <Panel
                  title="Microtask Queue"
                  gradient={GRAD.mq}
                  tokenTextColor="text-emerald-200"
                  tokenBorder={GRAD.mq}
                  items={step.mq}
                />
              </div>

              {/* Row 4: Console Output — fills remaining height */}
              <div className="flex-1 min-h-0 flex flex-col">
                <ConsoleOutput lines={step.out} prevLen={prevStep.out.length} />
              </div>
            </div>
          </LayoutGroup>

          {/* ── RIGHT: Code panel fills full grid height ── */}
          <div className="h-full">
            <CodePanel hl={step.hl} />
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center mt-44 justify-center gap-5">
          <button
            onClick={reset}
            className="px-4 py-2 text-sm font-medium rounded-xl transition-colors"
            style={{
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.09)",
            }}
          >
            ↺ Reset
          </button>
          <button
            onClick={prev}
            disabled={idx === 0}
            className="px-4 py-2 text-sm font-medium rounded-xl transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            style={{
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.09)",
            }}
          >
            ← Prev
          </button>
          <button
            onClick={() => setPlaying((p) => !p)}
            disabled={idx === total - 1}
            className={`px-7 py-2 text-sm font-bold rounded-xl transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
              playing
                ? "bg-red-600 hover:bg-red-500"
                : "bg-cyan-600 hover:bg-cyan-500"
            }`}
          >
            {playing ? "⏸ Pause" : "▶ Play"}
          </button>
          <button
            onClick={next}
            disabled={idx === total - 1}
            className="px-4 py-2 text-sm font-medium rounded-xl transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            style={{
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.09)",
            }}
          >
            Next →
          </button>
        </div>

        {/* Progress bar */}
        <div
          className="rounded-full h-1 overflow-hidden"
          style={{ background: "rgba(255,255,255,0.07)" }}
        >
          <motion.div
            style={{ background: GRAD.el }}
            className="h-full rounded-full"
            animate={{ width: `${(idx / (total - 1)) * 100}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>

        {/* Step dots */}
        <div className="flex items-center justify-center gap-1 pb-2 flex-wrap">
          {STEPS.map((s, i) => (
            <button
              key={i}
              onClick={() => {
                setIdx(i);
                setPlaying(false);
              }}
              title={`Step ${i + 1}`}
              className={`rounded-full transition-all duration-200 ${
                i === idx
                  ? "w-5 h-2 bg-cyan-400"
                  : i < idx
                    ? "w-2 h-2 bg-cyan-800 hover:bg-cyan-600"
                    : "w-2 h-2 bg-gray-700 hover:bg-gray-600"
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
