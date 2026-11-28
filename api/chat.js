// 충주어린이집 아이양육 상담 챗봇 — Claude에게 질문을 전달하는 서버 부분
// ------------------------------------------------------------------
// 홈페이지 채팅창이 /api/chat 으로 { messages: [{role, content}, ...] } 를 보내면
// chatbot/instructions.md(상담 원칙)와 chatbot/knowledge/*.md(참고자료)를 붙여
// Claude에게 묻고, 답을 글자가 써지는 대로 돌려보냅니다.
//
// 필요한 설정 (Vercel → Settings → Environment Variables)
//   ANTHROPIC_API_KEY   Claude API 키 (필수)
//   ALLOWED_ORIGINS     채팅을 허용할 홈페이지 주소, 쉼표로 구분 (선택)
//   CHAT_MODEL          사용할 모델 (선택, 기본 claude-opus-5-5)
//   CHATBOT_SOURCE_URL  상담 자료를 읽어올 주소 (선택, 기본 GitHub main 가지의 chatbot 폴더)

const fs = require("fs");
const path = require("path");
const AnthropicModule = require("@anthropic-ai/sdk");
const Anthropic = AnthropicModule.default || AnthropicModule;

const MODEL = process.env.CHAT_MODEL || "claude-opus-5-5";
const DEFAULT_ORIGINS = [
  "https://soyoungra-cell.github.io",
  "http://localhost:8080",
  "http://127.0.0.1:8080",
];
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || "")
  .split(",").map((s) => s.trim()).filter(Boolean);

const MAX_TURNS = 20;            // 한 대화에서 기억하는 최대 메시지 수
const MAX_CHARS = 2000;          // 한 번에 보낼 수 있는 글자 수
const RATE_LIMIT = 20;           // 같은 사람이 10분 동안 보낼 수 있는 질문 수
const RATE_WINDOW_MS = 10 * 60 * 1000;

// ── 상담 원칙과 참고자료 읽기 ──
// GitHub 저장소의 chatbot 폴더에서 읽어옵니다. 그래서 GitHub에서 .md 파일을 고치면
// 서버를 다시 배포하지 않아도 10분 안에 챗봇에 반영됩니다.
// 읽을 참고자료 목록은 chatbot/knowledge/files.txt 에 한 줄에 하나씩 적습니다.
const SOURCE_URL = (process.env.CHATBOT_SOURCE_URL ||
  "https://raw.githubusercontent.com/soyoungra-cell/chungju-kindergarten/main/chatbot/").replace(/\/?$/, "/");
const LOCAL_ROOT = path.join(process.cwd(), "chatbot");
const REFRESH_MS = 10 * 60 * 1000;
let loaded = null;          // { system, at }

async function readSource(rel) {
  try {
    const r = await fetch(SOURCE_URL + rel.split("/").map(encodeURIComponent).join("/"), { cache: "no-store" });
    if (r.ok) return await r.text();
    throw new Error(`HTTP ${r.status}`);
  } catch (e) {
    const local = path.join(LOCAL_ROOT, rel);       // 내 컴퓨터에서 시험할 때
    if (fs.existsSync(local)) return fs.readFileSync(local, "utf8");
    throw new Error(`${rel}: ${e.message}`);
  }
}

async function buildSystem() {
  const instructions = await readSource("instructions.md");
  const list = (await readSource("knowledge/files.txt"))
    .split("\n").map((s) => s.trim()).filter((s) => s && !s.startsWith("#"));
  const docs = await Promise.all(list.map(async (f) =>
    `<document name="${f}">\n${(await readSource("knowledge/" + f)).trim()}\n</document>`));
  return [
    { type: "text", text: instructions.trim() },
    {
      type: "text",
      text: `# 참고자료\n아래 자료를 바탕으로 상담합니다.\n\n${docs.join("\n\n")}`,
      // 참고자료는 매번 같으므로 1시간 동안 저장해 두고 재사용합니다(비용 절약).
      cache_control: { type: "ephemeral", ttl: "1h" },
    },
  ];
}

async function getSystem() {
  if (loaded && Date.now() - loaded.at < REFRESH_MS) return loaded.system;
  try {
    loaded = { system: await buildSystem(), at: Date.now() };
  } catch (e) {
    console.error("chatbot 자료 읽기 실패", e.message);
    if (!loaded) throw e;                            // 예전에 읽어둔 자료가 있으면 그대로 씁니다
    loaded.at = Date.now() - REFRESH_MS + 60 * 1000; // 1분 뒤 다시 시도
  }
  return loaded.system;
}

const client = new Anthropic(); // ANTHROPIC_API_KEY 환경변수를 자동으로 읽습니다.

// ── 간단한 사용량 제한 (같은 서버 인스턴스 안에서만 적용되는 1차 방어) ──
const hits = new Map();
function rateLimited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > RATE_LIMIT;
}

function setCors(req, res) {
  const origin = req.headers.origin;
  const allowed = ALLOWED_ORIGINS.length ? ALLOWED_ORIGINS : DEFAULT_ORIGINS;
  const host = req.headers.host;
  if (origin && (allowed.includes(origin) || origin === `https://${host}`)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  return !origin || allowed.includes(origin) || origin === `https://${host}`;
}

function cleanMessages(raw) {
  if (!Array.isArray(raw)) return null;
  const msgs = raw
    .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
    .map((m) => ({ role: m.role, content: m.content.trim().slice(0, MAX_CHARS) }))
    .filter((m) => m.content.length > 0)
    .slice(-MAX_TURNS);
  while (msgs.length && msgs[0].role !== "user") msgs.shift();
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") return null;
  return msgs;
}

module.exports = async (req, res) => {
  const originOk = setCors(req, res);
  if (req.method === "OPTIONS") { res.status(204).end(); return; }
  if (req.method !== "POST") { res.status(405).json({ error: "POST만 허용됩니다." }); return; }
  if (!originOk) { res.status(403).json({ error: "허용되지 않은 주소입니다." }); return; }
  if (!process.env.ANTHROPIC_API_KEY) {
    res.status(500).json({ error: "챗봇이 아직 설정되지 않았습니다. (ANTHROPIC_API_KEY)" });
    return;
  }

  const ip = String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "").split(",")[0].trim();
  if (rateLimited(ip)) {
    res.status(429).json({ error: "질문이 너무 많아요. 10분 뒤에 다시 이용해 주세요." });
    return;
  }

  let body;
  try { body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {}); }
  catch { res.status(400).json({ error: "요청 형식이 올바르지 않습니다." }); return; }

  const messages = cleanMessages(body.messages);
  if (!messages) { res.status(400).json({ error: "질문 내용이 없습니다." }); return; }

  res.setHeader("Content-Type", "text/plain; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Accel-Buffering", "no");
  res.statusCode = 200;

  try {
    const system = await getSystem();
    const stream = client.beta.messages.stream({
      model: MODEL,
      max_tokens: 4000,
      system,
      messages,
      // 일상 상담에는 깊은 추론이 필요 없어 'low'로 빠르고 저렴하게 답합니다.
      output_config: { effort: "low" },
      // 드물게 Claude가 답변을 거절하면 서버가 다른 모델로 자동 재시도합니다.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    });

    stream.on("text", (delta) => { res.write(delta); });
    const final = await stream.finalMessage();

    if (final.stop_reason === "refusal") {
      res.write("\n\n죄송해요, 이 질문에는 답변드리기 어려워요. 어린이집(043-852-2493)으로 직접 문의해 주세요.");
    } else if (final.stop_reason === "max_tokens") {
      res.write("\n\n(답변이 길어 여기까지만 보여드려요. 이어서 궁금한 점을 물어봐 주세요.)");
    }
    const u = final.usage || {};
    console.log(`chat ok model=${final.model} in=${u.input_tokens} cache_read=${u.cache_read_input_tokens} cache_write=${u.cache_creation_input_tokens} out=${u.output_tokens}`);
    res.end();
  } catch (err) {
    let msg = "잠시 연결이 원활하지 않아요. 조금 뒤에 다시 시도해 주세요.";
    if (err instanceof Anthropic.AuthenticationError) msg = "챗봇 설정(API 키)에 문제가 있어요. 어린이집에 알려주세요.";
    else if (err instanceof Anthropic.RateLimitError) msg = "지금 질문이 많아요. 잠시 후 다시 시도해 주세요.";
    console.error("chat error", err && err.status, err && err.message);
    if (!res.headersSent) { res.status(502).json({ error: msg }); }
    else { res.write(`\n\n[오류] ${msg}`); res.end(); }
  }
};
