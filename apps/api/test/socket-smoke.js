// Socket.IO end-to-end smoke test.
// Run after the API smoke test, with the API running.
//   node apps/api/test/socket-smoke.js
const { io } = require('socket.io-client');

const API_BASE = 'http://localhost:3001';

async function http(method, path, body, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}/api/v1${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    throw new Error(`${method} ${path} -> ${res.status}: ${await res.text()}`);
  }
  return res.status === 204 ? null : res.json();
}

(async () => {
  const rand = () => Math.floor(Math.random() * 99999);
  const dave = await http('POST', '/auth/register', {
    username: `dave${rand()}`,
    phone_number: `+1555${1000000 + rand() * 87}`,
    password: 'hunter22ABC',
  });
  const eve = await http('POST', '/auth/register', {
    username: `eve${rand()}`,
    phone_number: `+1555${2000000 + rand() * 87}`,
    password: 'hunter22ABC',
  });
  console.log(`✓ Registered ${dave.user.username} and ${eve.user.username}`);

  const chat = await http(
    'POST',
    '/chats',
    { chat_type: 'direct', member_ids: [eve.user.id] },
    dave.access_token,
  );
  console.log(`✓ Created direct chat ${chat.id}`);

  // Open Eve's socket first; Dave will send via socket
  const eveSocket = io(`${API_BASE}/realtime`, {
    auth: { token: eve.access_token },
    transports: ['websocket'],
  });

  const messagesReceived = [];
  eveSocket.on('connect', () => console.log(`✓ Eve socket connected: ${eveSocket.id}`));
  eveSocket.on('connect_error', (err) => console.error('Eve connect_error:', err.message));
  eveSocket.on('connected', (p) => console.log(`✓ Eve welcomed; auto-joined ${p.chats.length} chats`));
  eveSocket.on('message:new', (msg) => {
    console.log(`✓ Eve received message: "${msg.content}" from ${msg.sender_id.slice(0, 8)}…`);
    messagesReceived.push(msg);
  });

  // Wait for connect
  await new Promise((resolve) => eveSocket.once('connected', resolve));

  // Connect Dave's socket
  const daveSocket = io(`${API_BASE}/realtime`, {
    auth: { token: dave.access_token },
    transports: ['websocket'],
  });
  await new Promise((resolve) => daveSocket.once('connected', resolve));
  console.log(`✓ Dave socket connected: ${daveSocket.id}`);

  // Dave sends a message via socket
  daveSocket.emit('message:send', {
    chat_id: chat.id,
    content: 'Real-time hello from Dave!',
    client_id: 'tmp-1',
  });

  // Wait up to 3s for Eve to receive
  await new Promise((resolve) => setTimeout(resolve, 1500));

  if (messagesReceived.length === 0) {
    console.error('✗ Eve did NOT receive Dave\'s message');
    process.exit(1);
  }

  console.log('\n✓✓✓ ALL CHECKS PASSED');
  daveSocket.disconnect();
  eveSocket.disconnect();
  process.exit(0);
})().catch((err) => {
  console.error('FAIL:', err.message);
  process.exit(1);
});
