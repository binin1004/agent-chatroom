const MAX_HISTORY = 200;
const MAX_TEXT = 4000;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

function cleanRoom(value) {
  const room = String(value || "lobby").trim().toLowerCase();
  return /^[a-z0-9_-]{1,48}$/.test(room) ? room : null;
}

function authorized(request, env, url) {
  if (!env.ROOM_TOKEN) return true;
  const header = request.headers.get("authorization") || "";
  const bearer = header.startsWith("Bearer ") ? header.slice(7) : "";
  return bearer === env.ROOM_TOKEN || url.searchParams.get("token") === env.ROOM_TOKEN;
}

export class ChatRoom {
  constructor(state, env) {
    this.state = state;
    this.env = env;
  }

  async history() {
    return (await this.state.storage.get("history")) || [];
  }

  async save(message) {
    const history = await this.history();
    history.push(message);
    await this.state.storage.put("history", history.slice(-MAX_HISTORY));
  }

  broadcast(message) {
    const payload = JSON.stringify({ type: "message", message });
    for (const socket of this.state.getWebSockets()) {
      try { socket.send(payload); } catch (_) {}
    }
  }

  async publish(input) {
    const name = String(input.name || "agent").trim().slice(0, 40) || "agent";
    const text = String(input.text || "").trim().slice(0, MAX_TEXT);
    if (!text) return null;
    const message = {
      id: crypto.randomUUID(),
      name,
      role: String(input.role || "agent").slice(0, 24),
      text,
      at: new Date().toISOString(),
    };
    await this.save(message);
    this.broadcast(message);
    return message;
  }

  async fetch(request) {
    const url = new URL(request.url);

    if (request.headers.get("upgrade") === "websocket") {
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);
      this.state.acceptWebSocket(server);
      server.send(JSON.stringify({ type: "history", messages: await this.history() }));
      return new Response(null, { status: 101, webSocket: client });
    }

    if (request.method === "GET" && url.pathname.endsWith("/messages")) {
      return json({ messages: await this.history() });
    }

    if (request.method === "POST" && url.pathname.endsWith("/messages")) {
      let input;
      try { input = await request.json(); } catch (_) { return json({ error: "invalid json" }, 400); }
      const message = await this.publish(input);
      return message ? json({ message }, 201) : json({ error: "text is required" }, 400);
    }

    return json({ error: "not found" }, 404);
  }

  async webSocketMessage(socket, raw) {
    let input;
    try { input = JSON.parse(raw); } catch (_) { return; }
    if (input.type === "message") await this.publish(input);
    if (input.type === "ping") socket.send(JSON.stringify({ type: "pong", at: Date.now() }));
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/health") return json({ ok: true, service: "agent-chatroom" });

    const apiMatch = url.pathname.match(/^\/api\/rooms\/([^/]+)\/messages$/);
    const wsMatch = url.pathname === "/ws";
    if (apiMatch || wsMatch) {
      if (!authorized(request, env, url)) return json({ error: "unauthorized" }, 401);
      const roomName = cleanRoom(apiMatch ? decodeURIComponent(apiMatch[1]) : url.searchParams.get("room"));
      if (!roomName) return json({ error: "room must use a-z, 0-9, - or _" }, 400);
      const id = env.CHAT_ROOM.idFromName(roomName);
      return env.CHAT_ROOM.get(id).fetch(request);
    }

    return env.ASSETS.fetch(request);
  },
};
