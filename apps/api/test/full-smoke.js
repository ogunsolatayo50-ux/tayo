// Full end-to-end smoke test covering Phase 1 + early Phase 2 features.
// Run after the API is started (and DB available) with:
//   node apps/api/test/full-smoke.js
const { io } = require('socket.io-client');

const API_BASE = 'http://localhost:3001';
let pass = 0;
let fail = 0;

function check(label, ok, detail) {
  if (ok) {
    pass += 1;
    console.log(`  ✓ ${label}${detail ? ` — ${detail}` : ''}`);
  } else {
    fail += 1;
    console.error(`  ✗ ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

async function http(method, path, body, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}/api/v1${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  return { status: res.status, data };
}

const rand = () => Math.floor(Math.random() * 999999);

(async () => {
  console.log('\n[1/8] Auth: register + login');
  const aliceReg = await http('POST', '/auth/register', {
    username: `alice${rand()}`,
    phone_number: `+1555${1000000 + rand() % 8999999}`,
    password: 'hunter22ABC',
    first_name: 'Alice',
    last_name: 'Anderson',
  });
  check('register Alice -> 201', aliceReg.status === 201);
  const alice = aliceReg.data;

  const bobReg = await http('POST', '/auth/register', {
    username: `bob${rand()}`,
    phone_number: `+1555${2000000 + rand() % 7999999}`,
    password: 'hunter22ABC',
    first_name: 'Bob',
  });
  check('register Bob -> 201', bobReg.status === 201);
  const bob = bobReg.data;

  const carolReg = await http('POST', '/auth/register', {
    username: `carol${rand()}`,
    phone_number: `+1555${3000000 + rand() % 6999999}`,
    password: 'hunter22ABC',
    first_name: 'Carol',
  });
  check('register Carol -> 201', carolReg.status === 201);
  const carol = carolReg.data;

  // Login Alice with phone number
  const loginByPhone = await http('POST', '/auth/login', {
    identifier: alice.user.phone_number,
    password: 'hunter22ABC',
  });
  check('login by phone -> 200', loginByPhone.status === 200);
  check('login by phone returns same user', loginByPhone.data?.user?.id === alice.user.id);

  // Wrong password
  const wrongPwd = await http('POST', '/auth/login', {
    identifier: alice.user.username,
    password: 'wrong-password',
  });
  check('wrong password -> 401', wrongPwd.status === 401);

  console.log('\n[2/8] /auth/me');
  const me = await http('GET', '/auth/me', null, alice.access_token);
  check('GET /auth/me with token -> 200', me.status === 200);
  check('me returns my id', me.data?.userId === alice.user.id);

  const meNoAuth = await http('GET', '/auth/me');
  check('GET /auth/me without token -> 401', meNoAuth.status === 401);

  console.log('\n[3/8] User search');
  const searchAlice = await http(
    'GET',
    `/users/search?q=${alice.user.first_name}`,
    null,
    bob.access_token,
  );
  check('search "Alice" by Bob -> 200', searchAlice.status === 200);
  check(
    'search returns Alice',
    Array.isArray(searchAlice.data) &&
      searchAlice.data.some((u) => u.id === alice.user.id),
  );
  check(
    'search excludes self',
    Array.isArray(searchAlice.data) &&
      !searchAlice.data.some((u) => u.id === bob.user.id),
  );

  console.log('\n[4/8] Direct chat');
  const dm = await http(
    'POST',
    '/chats',
    { chat_type: 'direct', member_ids: [bob.user.id] },
    alice.access_token,
  );
  check('Alice creates DM with Bob -> 201', dm.status === 201);
  check('chat type direct', dm.data?.chat_type === 'direct');

  // Idempotent — second create should return same chat
  const dm2 = await http(
    'POST',
    '/chats',
    { chat_type: 'direct', member_ids: [bob.user.id] },
    alice.access_token,
  );
  check('duplicate DM dedupes to same chat id', dm2.data?.id === dm.data.id);

  // Carol cannot read this chat
  const carolPeek = await http(
    'GET',
    `/chats/${dm.data.id}`,
    null,
    carol.access_token,
  );
  check("non-member 403/404 from /chats/:id", carolPeek.status === 403 || carolPeek.status === 404);

  console.log('\n[5/8] Messages');
  const msg1 = await http(
    'POST',
    `/chats/${dm.data.id}/messages`,
    { content: 'Hello, Bob!' },
    alice.access_token,
  );
  check('Alice sends message -> 201', msg1.status === 201);
  const msg2 = await http(
    'POST',
    `/chats/${dm.data.id}/messages`,
    { content: 'Hi Alice!' },
    bob.access_token,
  );
  check('Bob replies -> 201', msg2.status === 201);

  const list = await http(
    'GET',
    `/chats/${dm.data.id}/messages`,
    null,
    alice.access_token,
  );
  check('list messages -> 200', list.status === 200);
  check('list returns 2 messages', Array.isArray(list.data) && list.data.length === 2);

  console.log('\n[6/8] Reactions');
  const react = await http(
    'POST',
    `/messages/${msg1.data.id}/reactions`,
    { emoji: '👍' },
    bob.access_token,
  );
  check('Bob reacts to Alice msg -> 201', react.status === 201);
  // Idempotent
  const react2 = await http(
    'POST',
    `/messages/${msg1.data.id}/reactions`,
    { emoji: '👍' },
    bob.access_token,
  );
  check('Repeated reaction returns same id', react2.data?.id === react.data?.id);

  const reactionList = await http(
    'GET',
    `/messages/${msg1.data.id}/reactions`,
    null,
    alice.access_token,
  );
  check('reaction list shows the 👍', reactionList.data?.length === 1);

  // Unreact
  const unreact = await http(
    'DELETE',
    `/messages/${msg1.data.id}/reactions/${encodeURIComponent('👍')}`,
    null,
    bob.access_token,
  );
  check('DELETE reaction -> 204', unreact.status === 204);

  console.log('\n[7/8] Group chat');
  const group = await http(
    'POST',
    '/chats',
    {
      chat_type: 'group',
      name: 'The Crew',
      member_ids: [bob.user.id, carol.user.id],
    },
    alice.access_token,
  );
  check('group create -> 201', group.status === 201);
  check('group has name', group.data?.name === 'The Crew');

  const groupMembers = await http(
    'GET',
    `/chats/${group.data.id}/members`,
    null,
    alice.access_token,
  );
  check('group has 3 members', groupMembers.data?.length === 3);

  // Bob (admin) can read; Bob is just a member, so can he add? No, only owners/admins
  const adding = await http(
    'POST',
    `/chats/${group.data.id}/members`,
    { user_id: alice.user.id }, // already there - Bob can't add anyone (not admin)
    bob.access_token,
  );
  check('non-admin add member rejected (403)', adding.status === 403);

  console.log('\n[8/8] Realtime broadcast');
  const aliceSocket = io(`${API_BASE}/realtime`, {
    auth: { token: alice.access_token },
    transports: ['websocket'],
  });
  const bobSocket = io(`${API_BASE}/realtime`, {
    auth: { token: bob.access_token },
    transports: ['websocket'],
  });

  await Promise.all([
    new Promise((r) => aliceSocket.once('connected', r)),
    new Promise((r) => bobSocket.once('connected', r)),
  ]);
  check('both sockets connect', true);

  const received = [];
  bobSocket.on('message:new', (m) => received.push(m));

  aliceSocket.emit('message:send', {
    chat_id: group.data.id,
    content: 'Group hello!',
    client_id: 'tmp-x',
  });
  await new Promise((r) => setTimeout(r, 800));
  check(
    'Bob received realtime broadcast',
    received.length > 0 && received[0].content === 'Group hello!',
  );

  aliceSocket.disconnect();
  bobSocket.disconnect();

  console.log('\n────────────────────────────────────────');
  console.log(`  ${pass} passed, ${fail} failed`);
  console.log('────────────────────────────────────────');
  process.exit(fail === 0 ? 0 : 1);
})().catch((err) => {
  console.error('FATAL:', err);
  process.exit(1);
});
