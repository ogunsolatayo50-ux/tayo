import { sign } from 'jsonwebtoken';
import { Socket } from 'socket.io';
import { getJwtSecret } from '../../auth/jwt.config';
import { CallsService } from '../../calls/calls.service';
import { ChatsService } from '../../chats/chats.service';
import { PrismaService } from '../../../prisma/prisma.service';
import { MessagesGateway } from './messages.gateway';

function createGateway() {
  const assertUserIsChatMember = jest.fn().mockResolvedValue(undefined);
  const getSignalableSessionForUser = jest.fn().mockResolvedValue({
    callId: 'call-1',
    chatId: 'chat-1',
    callerId: 'user-a',
    receiverId: 'user-b',
    callType: 'voice',
    status: 'ringing',
  });
  const rejectSession = jest.fn().mockResolvedValue(undefined);
  const endSession = jest.fn().mockResolvedValue(undefined);
  const userFindUnique = jest.fn().mockResolvedValue({
    settings: {
      lastSeenPrivacy: 'everyone',
    },
  });
  const chatMemberFindMany = jest.fn().mockResolvedValue([]);
  const prisma = {
    chatMember: {
      findMany: chatMemberFindMany,
    },
    pushSubscription: {
      findMany: jest.fn(),
      delete: jest.fn(),
    },
    user: {
      findUnique: userFindUnique,
    },
  } as unknown as PrismaService;

  const chatsService = {
    assertUserIsChatMember,
  } as unknown as ChatsService;

  const callsService = {
    endSession,
    getSignalableSessionForUser,
    rejectSession,
  } as unknown as CallsService;

  const gateway = new MessagesGateway(prisma, chatsService, callsService);
  const roomEmit = jest.fn();
  const serverEmit = jest.fn();
  const serverTo = jest.fn(() => ({
    emit: roomEmit,
  }));

  gateway.server = {
    emit: serverEmit,
    to: serverTo,
  } as never;

  return {
    assertUserIsChatMember,
    endSession,
    getSignalableSessionForUser,
    gateway,
    chatMemberFindMany,
    rejectSession,
    roomEmit,
    serverEmit,
    serverTo,
    userFindUnique,
  };
}

function authenticateSocket(gateway: MessagesGateway, socket: Socket) {
  const authenticate = Reflect.get(gateway, 'authenticateSocket') as (
    client: Socket,
  ) => void;

  authenticate.call(gateway, socket);
}

function createSocket(socketId = 'socket-1') {
  const socketEmit = jest.fn();
  const toEmit = jest.fn();
  const socketJoin = jest.fn();
  const socketTo = jest.fn(() => ({
    emit: toEmit,
  }));
  const socket = {
    id: socketId,
    data: {
      userId: 'user-a',
      fullName: 'Alice',
      phoneNumber: '+10000000000',
    },
    handshake: {
      auth: {},
      headers: {},
      query: {},
    },
    emit: socketEmit,
    join: socketJoin,
    to: socketTo,
  } as unknown as Socket;

  return {
    socket,
    socketEmit,
    socketJoin,
    socketTo,
    toEmit,
  };
}

describe('MessagesGateway', () => {
  it('stores authenticated socket data from a valid JWT', () => {
    const { gateway } = createGateway();
    const { socket } = createSocket();
    socket.data = {};
    socket.handshake.auth = {
      token: sign(
        {
          sub: 'user-jwt',
          fullName: 'JWT User',
          phoneNumber: '+12223334444',
        },
        getJwtSecret(),
        { expiresIn: '1h' },
      ),
    };

    authenticateSocket(gateway, socket);

    expect(socket.data).toMatchObject({
      userId: 'user-jwt',
      fullName: 'JWT User',
      phoneNumber: '+12223334444',
    });
  });

  it('rejects missing socket JWTs', () => {
    const { gateway } = createGateway();
    const { socket } = createSocket();
    socket.handshake.auth = {};

    expect(() => authenticateSocket(gateway, socket)).toThrow(
      'Missing socket authentication token.',
    );
  });

  it('rejects expired socket JWTs', () => {
    const { gateway } = createGateway();
    const { socket } = createSocket();
    socket.handshake.auth = {
      token: sign(
        {
          sub: 'user-jwt',
          fullName: 'JWT User',
          phoneNumber: '+12223334444',
          exp: Math.floor(Date.now() / 1000) - 60,
        },
        getJwtSecret(),
      ),
    };

    expect(() => authenticateSocket(gateway, socket)).toThrow('jwt expired');
  });

  it('registers the authenticated user room without trusting payload user IDs', () => {
    const { gateway } = createGateway();
    const { socket, socketJoin } = createSocket();

    gateway.handleRegisterUser(socket);

    expect(socketJoin).toHaveBeenCalledWith('user:user-a');
  });

  it('does not double-count duplicate online events from the same socket', async () => {
    const { gateway, serverEmit } = createGateway();
    const { socket } = createSocket();

    await gateway.handleConnection(socket);
    await gateway.handleUserOnline(socket);
    await gateway.handleDisconnect(socket);

    expect(serverEmit).toHaveBeenCalledTimes(2);
    expect(serverEmit).toHaveBeenNthCalledWith(1, 'presenceUpdate', {
      userId: 'user-a',
      userName: 'Alice',
      isOnline: true,
    });
    expect(serverEmit).toHaveBeenNthCalledWith(2, 'presenceUpdate', {
      userId: 'user-a',
      userName: 'Alice',
      isOnline: false,
    });
  });

  it('emits everyone presence to authenticated sockets with a stable user ID', async () => {
    const { gateway, serverEmit } = createGateway();
    const { socket } = createSocket();

    await gateway.handleConnection(socket);

    expect(serverEmit).toHaveBeenCalledWith('presenceUpdate', {
      userId: 'user-a',
      userName: 'Alice',
      isOnline: true,
    });
  });

  it('emits contacts-only presence to shared-chat user rooms only', async () => {
    const {
      chatMemberFindMany,
      gateway,
      roomEmit,
      serverEmit,
      serverTo,
      userFindUnique,
    } = createGateway();
    const { socket } = createSocket();

    chatMemberFindMany.mockResolvedValueOnce([
      {
        chat: {
          members: [
            { userId: 'user-a' },
            { userId: 'user-b' },
            { userId: 'user-c' },
          ],
        },
      },
      {
        chat: {
          members: [{ userId: 'user-a' }, { userId: 'user-b' }],
        },
      },
    ]);

    userFindUnique.mockResolvedValueOnce({
      settings: {
        lastSeenPrivacy: 'contacts',
      },
    });

    await gateway.handleConnection(socket);

    expect(serverEmit).not.toHaveBeenCalled();
    expect(serverTo).toHaveBeenCalledWith('user:user-b');
    expect(serverTo).toHaveBeenCalledWith('user:user-c');
    expect(roomEmit).toHaveBeenCalledTimes(2);
    expect(roomEmit).toHaveBeenCalledWith('presenceUpdate', {
      userId: 'user-a',
      userName: 'Alice',
      isOnline: true,
    });
  });

  it('does not emit presence when lastSeenPrivacy is nobody', async () => {
    const { gateway, roomEmit, serverEmit, serverTo, userFindUnique } =
      createGateway();
    const { socket } = createSocket();

    userFindUnique.mockResolvedValueOnce({
      settings: {
        lastSeenPrivacy: 'nobody',
      },
    });

    await gateway.handleConnection(socket);

    expect(serverEmit).not.toHaveBeenCalled();
    expect(serverTo).not.toHaveBeenCalled();
    expect(roomEmit).not.toHaveBeenCalled();
  });

  it('emits offline only when the final socket disconnects', async () => {
    const { gateway, serverEmit } = createGateway();
    const { socket: firstSocket } = createSocket('socket-1');
    const { socket: secondSocket } = createSocket('socket-2');

    await gateway.handleConnection(firstSocket);
    await gateway.handleConnection(secondSocket);
    await gateway.handleDisconnect(firstSocket);
    await gateway.handleDisconnect(secondSocket);

    expect(serverEmit).toHaveBeenCalledTimes(2);
    expect(serverEmit).toHaveBeenNthCalledWith(1, 'presenceUpdate', {
      userId: 'user-a',
      userName: 'Alice',
      isOnline: true,
    });
    expect(serverEmit).toHaveBeenNthCalledWith(2, 'presenceUpdate', {
      userId: 'user-a',
      userName: 'Alice',
      isOnline: false,
    });
  });

  it('checks chat membership before joining chat rooms', async () => {
    const { assertUserIsChatMember, gateway } = createGateway();
    const { socket, socketJoin } = createSocket();

    await gateway.handleJoinChat(socket, 'chat-1');

    expect(assertUserIsChatMember).toHaveBeenCalledWith('chat-1', 'user-a');
    expect(socketJoin).toHaveBeenCalledWith('chat-1');
  });

  it('sends a joinChat presence snapshot only for visible chat members', async () => {
    const { chatMemberFindMany, gateway } = createGateway();
    const { socket, socketEmit } = createSocket();

    const onlineUserSocketCounts = Reflect.get(
      gateway,
      'onlineUserSocketCounts',
    ) as Map<string, number>;
    onlineUserSocketCounts.set('user-b', 1);
    onlineUserSocketCounts.set('user-c', 1);

    chatMemberFindMany.mockResolvedValueOnce([
      {
        user: {
          id: 'user-b',
          fullName: 'Bob',
          settings: {
            lastSeenPrivacy: 'contacts',
          },
        },
      },
      {
        user: {
          id: 'user-c',
          fullName: 'Cara',
          settings: {
            lastSeenPrivacy: 'nobody',
          },
        },
      },
      {
        user: {
          id: 'user-d',
          fullName: 'Dana',
          settings: {
            lastSeenPrivacy: 'everyone',
          },
        },
      },
    ]);

    await gateway.handleJoinChat(socket, 'chat-1');

    expect(socketEmit).toHaveBeenCalledWith('presenceUpdate', {
      userId: 'user-b',
      userName: 'Bob',
      isOnline: true,
    });
    expect(socketEmit).toHaveBeenCalledWith('presenceUpdate', {
      userId: 'user-d',
      userName: 'Dana',
      isOnline: false,
    });
    expect(socketEmit).not.toHaveBeenCalledWith('presenceUpdate', {
      userId: 'user-c',
      userName: 'Cara',
      isOnline: true,
    });
  });

  it('derives typing identity from the authenticated socket user', async () => {
    const { gateway } = createGateway();
    const { socket, socketTo, toEmit } = createSocket();

    await gateway.handleTypingStart(socket, {
      chatId: 'chat-1',
      userName: 'Mallory',
    });

    expect(socketTo).toHaveBeenCalledWith('chat-1');
    expect(toEmit).toHaveBeenCalledWith('typingStart', {
      chatId: 'chat-1',
      userName: 'Alice',
    });
  });

  it('sanitizes call signaling sender and target from the authenticated session', async () => {
    const { gateway, getSignalableSessionForUser, roomEmit, serverTo } =
      createGateway();
    const { socket } = createSocket();

    await gateway.handleCallOffer(socket, {
      chatId: 'chat-1',
      callId: 'call-1',
      callType: 'voice',
      fromUserId: 'attacker',
      fromUserName: 'Mallory',
      toUserId: 'user-b',
      signal: { sdp: 'offer' },
    });

    expect(getSignalableSessionForUser).toHaveBeenCalledWith(
      'call-1',
      'user-a',
      'call:offer',
    );
    expect(serverTo).toHaveBeenCalledWith('user:user-b');
    expect(roomEmit).toHaveBeenCalledWith('call:offer', {
      chatId: 'chat-1',
      callId: 'call-1',
      callType: 'voice',
      fromUserId: 'user-a',
      fromUserName: 'Alice',
      toUserId: 'user-b',
      signal: { sdp: 'offer' },
      reason: undefined,
    });
  });

  it('does not forward stale call signals rejected by the call service', async () => {
    const { gateway, getSignalableSessionForUser, roomEmit, serverTo } =
      createGateway();
    const { socket } = createSocket();

    getSignalableSessionForUser.mockRejectedValueOnce(
      new Error('Call is no longer active for this signal.'),
    );

    await expect(
      gateway.handleCallOffer(socket, {
        chatId: 'chat-1',
        callId: 'call-1',
        callType: 'voice',
        toUserId: 'user-b',
        signal: { sdp: 'offer' },
      }),
    ).rejects.toThrow('Call is no longer active for this signal.');

    expect(serverTo).not.toHaveBeenCalled();
    expect(roomEmit).not.toHaveBeenCalled();
  });

  it('persists terminal reject state before forwarding the reject signal', async () => {
    const { gateway, rejectSession, roomEmit, serverTo } = createGateway();
    const { socket } = createSocket();

    await gateway.handleCallReject(socket, {
      chatId: 'chat-1',
      callId: 'call-1',
      callType: 'voice',
      toUserId: 'user-b',
      reason: 'declined',
    });

    expect(rejectSession).toHaveBeenCalledWith('call-1', 'user-a');
    expect(serverTo).toHaveBeenCalledWith('user:user-b');
    expect(roomEmit).toHaveBeenCalledWith('call:reject', {
      chatId: 'chat-1',
      callId: 'call-1',
      callType: 'voice',
      fromUserId: 'user-a',
      fromUserName: 'Alice',
      toUserId: 'user-b',
      signal: undefined,
      reason: 'declined',
    });
  });

  it('persists terminal end state before forwarding the end signal', async () => {
    const { endSession, gateway, roomEmit, serverTo } = createGateway();
    const { socket } = createSocket();

    await gateway.handleCallEnd(socket, {
      chatId: 'chat-1',
      callId: 'call-1',
      callType: 'voice',
      toUserId: 'user-b',
    });

    expect(endSession).toHaveBeenCalledWith('call-1', 'user-a');
    expect(serverTo).toHaveBeenCalledWith('user:user-b');
    expect(roomEmit).toHaveBeenCalledWith('call:end', {
      chatId: 'chat-1',
      callId: 'call-1',
      callType: 'voice',
      fromUserId: 'user-a',
      fromUserName: 'Alice',
      toUserId: 'user-b',
      signal: undefined,
      reason: undefined,
    });
  });
});
