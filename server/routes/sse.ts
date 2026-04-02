import { Router } from "express";

export const sseRouter = Router();

// groupChatId별로 연결(res)을 보관
const clientsByGroupChat = new Map<number, Map<string, any>>();

function sseWrite(res: any, event: string, data: any) {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

sseRouter.get("/groupchats/:groupChatId/stream", (req, res) => {
  const groupChatId = Number(req.params.groupChatId);
  const clientId = `${Date.now()}_${Math.random().toString(16).slice(2)}`;

  console.log(`[🔵 SSE-GC] 연결 시작: groupChatId=${groupChatId}, clientId=${clientId}`);

  // SSE 헤더
  res.status(200);
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.flushHeaders?.();

  // 등록
  if (!clientsByGroupChat.has(groupChatId)) {
    clientsByGroupChat.set(groupChatId, new Map());
  }
  clientsByGroupChat.get(groupChatId)!.set(clientId, res);

  const totalClients = clientsByGroupChat.get(groupChatId)!.size;
  console.log(`[🔵 SSE-GC] 연결 완료: groupChatId=${groupChatId}, 현재 클라이언트=${totalClients}개`);

  // 첫 패킷
  sseWrite(res, "connected", { groupChatId, clientId, ts: Date.now() });

  // keep-alive ping (프록시/브라우저가 끊는 것 방지)
  const ping = setInterval(() => {
    try {
      sseWrite(res, "ping", { ts: Date.now() });
    } catch (error) {
      console.log(`[🔵 SSE-GC] ping 실패: groupChatId=${groupChatId}, clientId=${clientId}`);
      clearInterval(ping);
    }
  }, 15000);

  req.on("close", () => {
    clearInterval(ping);
    const bucket = clientsByGroupChat.get(groupChatId);
    bucket?.delete(clientId);
    if (bucket && bucket.size === 0) clientsByGroupChat.delete(groupChatId);
    console.log(`[🔵 SSE-GC] 연결 종료: groupChatId=${groupChatId}, clientId=${clientId}, 남은 클라이언트=${bucket?.size || 0}개`);
  });
});

// ✅ 서버 어디서든 방송할 수 있게 export
export function broadcastToGroupChat(groupChatId: number, event: string, payload: any): number {
  const bucket = clientsByGroupChat.get(groupChatId);
  if (!bucket || bucket.size === 0) {
    console.log(`[🔵 SSE-GC BROADCAST] groupChatId=${groupChatId} 클라이언트 없음`);
    return 0;
  }

  let successCount = 0;
  for (const [clientId, res] of bucket) {
    try {
      sseWrite(res, event, payload);
      successCount++;
    } catch (error) {
      console.log(`[🔵 SSE-GC BROADCAST] 전송 실패: clientId=${clientId}`);
      bucket.delete(clientId);
    }
  }

  console.log(`[🔵 SSE-GC BROADCAST] groupChatId=${groupChatId}, event=${event}, 성공=${successCount}/${bucket.size}`);
  return successCount;
}

// 특정 groupChatId의 클라이언트 수 조회
export function getGroupChatClientCount(groupChatId: number): number {
  const bucket = clientsByGroupChat.get(groupChatId);
  return bucket?.size || 0;
}
