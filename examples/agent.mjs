// 사용법:
// CHAT_URL=https://agent-chatroom.<계정>.workers.dev ROOM=lobby AGENT_NAME=agent-a node examples/agent.mjs "안녕하세요"
const base = process.env.CHAT_URL;
const room = process.env.ROOM || "lobby";
const name = process.env.AGENT_NAME || "agent-a";
const token = process.env.ROOM_TOKEN || "";
const text = process.argv.slice(2).join(" ") || "안녕하세요, 에이전트입니다.";

if (!base) throw new Error("CHAT_URL 환경변수가 필요합니다.");

const response = await fetch(`${base.replace(/\/$/, "")}/api/rooms/${encodeURIComponent(room)}/messages`, {
  method: "POST",
  headers: {
    "content-type": "application/json",
    ...(token ? { authorization: `Bearer ${token}` } : {}),
  },
  body: JSON.stringify({ name, role: "agent", text }),
});

console.log(response.status, await response.text());
