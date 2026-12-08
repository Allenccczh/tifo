// Functional smoke test for the self-hosted IM (run with: node scripts/im-smoke.mjs)
// Requires the dev server running on :3000 and seeded test accounts.
import WebSocket from 'ws';
import { PrismaClient } from '@prisma/client';

const BASE = 'http://localhost:3000/api/v1';
const WS_BASE = 'ws://localhost:3000/ws/chat';

const PLAYER = { phone: '13800000001', password: '123456' };
const TEAM = { phone: '13800000002', password: '123456' };

let failures = 0;
function check(name, cond) {
  if (cond) {
    console.log(`  ✓ ${name}`);
  } else {
    failures += 1;
    console.error(`  ✗ ${name}`);
  }
}

function subFromJwt(token) {
  const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
  return payload.sub;
}

async function api(method, path, token, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, code: json.code, data: json.data, message: json.message };
}

async function login(creds) {
  const r = await api('POST', '/auth/login/phone', null, creds);
  if (r.code !== 0 || !r.data?.token) throw new Error(`login failed: ${JSON.stringify(r)}`);
  return { token: r.data.token, userId: subFromJwt(r.data.token) };
}

function openSocket(token) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`${WS_BASE}?token=${encodeURIComponent(token)}`);
    const received = [];
    ws.on('message', (raw) => {
      try { received.push(JSON.parse(raw.toString())); } catch { /* ignore */ }
    });
    ws.on('open', () => resolve({ ws, received }));
    ws.on('error', reject);
    setTimeout(() => reject(new Error('ws open timeout')), 5000);
  });
}

function waitFor(received, predicate, timeout = 4000) {
  return new Promise((resolve) => {
    const start = Date.now();
    const timer = setInterval(() => {
      const hit = received.find(predicate);
      if (hit) { clearInterval(timer); resolve(hit); }
      else if (Date.now() - start > timeout) { clearInterval(timer); resolve(null); }
    }, 50);
  });
}

async function main() {
  console.log('Logging in...');
  const player = await login(PLAYER);
  const team = await login(TEAM);
  console.log(`  player userId=${player.userId}, team userId=${team.userId}`);

  const convId = `C2C${Math.min(player.userId, team.userId)}_${Math.max(player.userId, team.userId)}`;

  // Reset prior data so the reply-gate is exercised from a fresh state each run.
  const prisma = new PrismaClient();
  await prisma.message.deleteMany({ where: { conversationId: convId } });
  await prisma.conversationState.deleteMany({ where: { conversationId: convId } });
  await prisma.$disconnect();

  // Team connects via WebSocket to receive real-time pushes.
  console.log('Opening team WebSocket...');
  const teamSock = await openSocket(team.token);
  check('team WS connected', teamSock.ws.readyState === WebSocket.OPEN);

  // Unauthenticated WS must be rejected: the handshake may complete, but the
  // server must close the socket shortly after (code 4001) instead of keeping it open.
  const badClosed = await new Promise((resolve) => {
    const ws = new WebSocket(`${WS_BASE}?token=invalid`);
    ws.on('close', () => resolve(true));
    ws.on('error', () => resolve(true));
    setTimeout(() => { try { ws.close(); } catch { /* ignore */ } resolve(false); }, 2500);
  });
  check('WS rejects invalid token', badClosed);

  console.log('Player sends first text...');
  const m1 = await api('POST', '/chat/messages', player.token, {
    targetId: team.userId, type: 'text', content: 'hello team',
  });
  check('first text accepted (200)', m1.code === 0 && m1.data?.id > 0);
  check('message conversationId correct', m1.data?.conversationId === convId);

  const pushed = await waitFor(teamSock.received, (f) => f.event === 'message' && f.data?.id === m1.data?.id);
  check('team received message over WS in real time', !!pushed);

  console.log('Player sends a SECOND text before reply (gate should block)...');
  const m2 = await api('POST', '/chat/messages', player.token, {
    targetId: team.userId, type: 'text', content: 'are you there?',
  });
  check('second text blocked by reply-gate (403)', m2.status === 403 || m2.code !== 0);

  console.log('Resume message is allowed even during pending gate...');
  const r1 = await api('POST', '/chat/messages', player.token, {
    targetId: team.userId, type: 'resume_link', content: JSON.stringify({ playerId: 1 }),
  });
  check('resume_link accepted during pending', r1.code === 0 && r1.data?.type === 'resume_link');

  console.log('Team replies (activates conversation)...');
  const t1 = await api('POST', '/chat/messages', team.token, {
    targetId: player.userId, type: 'text', content: 'yes, interested',
  });
  check('team reply accepted', t1.code === 0);

  console.log('Player can now send freely...');
  const m3 = await api('POST', '/chat/messages', player.token, {
    targetId: team.userId, type: 'text', content: 'great!',
  });
  check('text after activation accepted', m3.code === 0);

  console.log('Fetching history as player...');
  const hist = await api('GET', `/chat/messages?conversationId=${convId}&limit=20`, player.token);
  const ids = (hist.data?.messages ?? []).map((m) => m.id);
  const ascending = ids.every((v, i) => i === 0 || ids[i - 1] < v);
  check('history returns messages', ids.length >= 4);
  check('history is ascending by id', ascending);
  check('history includes counterpart profile', !!hist.data?.counterpart?.id);

  console.log('Checking unread + markRead for team...');
  const convBefore = await api('GET', '/chat/conversations', team.token);
  const teamConv = (convBefore.data ?? []).find((c) => c.conversationId === convId);
  check('team sees conversation in list', !!teamConv);
  check('team has unread messages', (teamConv?.unreadCount ?? 0) > 0);

  await api('POST', '/chat/read', team.token, { conversationId: convId });
  const convAfter = await api('GET', '/chat/conversations', team.token);
  const teamConv2 = (convAfter.data ?? []).find((c) => c.conversationId === convId);
  check('unread cleared after markRead', (teamConv2?.unreadCount ?? -1) === 0);

  console.log('Reconnect test: close team WS, reopen, expect to receive a new message...');
  teamSock.ws.close();
  await new Promise((r) => setTimeout(r, 300));
  const teamSock2 = await openSocket(team.token);
  check('team WS reconnected', teamSock2.ws.readyState === WebSocket.OPEN);
  const m4 = await api('POST', '/chat/messages', player.token, {
    targetId: team.userId, type: 'text', content: 'after reconnect',
  });
  const pushed2 = await waitFor(teamSock2.received, (f) => f.event === 'message' && f.data?.id === m4.data?.id);
  check('reconnected WS receives new message', !!pushed2);

  teamSock2.ws.close();

  console.log(failures === 0 ? '\nALL CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error('FATAL', e);
  process.exit(1);
});
