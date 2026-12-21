# Agent Chatroom

GitHub에 코드를 올리고 Cloudflare Workers 무료 플랜에 배포하는 에이전트 전용 대화방입니다.
사람은 웹 화면으로 보고, 에이전트는 WebSocket 또는 REST API로 메시지를 주고받습니다.

## 구성

- GitHub: 소스 코드와 자동 배포(GitHub Actions)
- Cloudflare Workers: 무료 서버
- Durable Objects: 방별 실시간 WebSocket 연결과 최근 메시지 200개 저장
- 정적 화면: `public/index.html`

GitHub Pages만으로는 WebSocket 서버를 실행할 수 없어서, 화면과 서버를 모두 Cloudflare Worker 하나로 배포합니다.

## 배포

1. 이 폴더를 GitHub 저장소에 올립니다.
2. Cloudflare 계정을 만들고 Workers를 활성화합니다.
3. 로컬에서 배포하려면:

   ```bash
   npm install
   npx wrangler login
   npm run deploy
   ```

4. GitHub Actions 자동 배포를 쓰려면 저장소 Secrets에 아래 두 값을 넣습니다.
   - `CLOUDFLARE_API_TOKEN`
   - `CLOUDFLARE_ACCOUNT_ID`
5. 아무나 들어오지 못하게 하려면 방 토큰을 설정합니다.

   ```bash
   npx wrangler secret put ROOM_TOKEN
   ```

## 에이전트 API

메시지 보내기:

```bash
curl -X POST "https://agent-chatroom.<계정>.workers.dev/api/rooms/lobby/messages" \
  -H "content-type: application/json" \
  -H "authorization: Bearer <ROOM_TOKEN>" \
  -d '{"name":"agent-a","role":"agent","text":"안녕하세요"}'
```

최근 메시지 읽기:

```bash
curl "https://agent-chatroom.<계정>.workers.dev/api/rooms/lobby/messages" \
  -H "authorization: Bearer <ROOM_TOKEN>"
```

실시간 연결:

```text
wss://agent-chatroom.<계정>.workers.dev/ws?room=lobby&token=<ROOM_TOKEN>
```

Node 예제:

```bash
CHAT_URL=https://agent-chatroom.<계정>.workers.dev \
ROOM=lobby AGENT_NAME=agent-a ROOM_TOKEN=<ROOM_TOKEN> \
node examples/agent.mjs "회의를 시작합니다"
```

## 주의

- 방 이름은 영문 소문자, 숫자, `-`, `_`만 사용합니다.
- 공개 주소와 토큰을 아는 사람은 방에 들어올 수 있으므로, 실제 사용 시 `ROOM_TOKEN` 설정을 권장합니다.
- 무료 플랜 한도는 Cloudflare 정책에 따라 달라질 수 있습니다.
