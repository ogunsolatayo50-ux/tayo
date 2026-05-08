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
  const prisma = {
    pushSubscription: {
      findMany: jest.fn(),
      delete: jest.fn(),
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
    rejectSession,
    roomEmit,
    serverEmit,
    serverTo,
  };
}

function authenticateSocket(gateway: MessagesGateway, socket: Socket) {
  const authenticate = Reflect.get(gateway, 'authenticateSocket') as (
    client: Socket,
  ) => void;

  authenticate.call(gateway, socket);
}

function createSocket() {
  const toEmit = jest.fn();
  const socketJoin = jest.fn();
  const socketTo = jest.fn(() => ({
    emit: toEmit,
  }));
  const socket = {
    id: 'socket-1',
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
    join: socketJoin,
    to: socketTo,
  } as unknown as Socket;

  return {
    socket,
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

  it('does not double-count duplicate online events from the same socket', () => {
    const { gateway, serverEmit } = createGateway();
    const { socket } = createSocket();

    gateway.handleConnection(socket);
    gateway.handleUserOnline(socket);
    gateway.handleDisconnect(socket);

    expect(serverEmit).toHaveBeenCalledTimes(2);
    expect(serverEmit).toHaveBeenNthCalledWith(1, 'presenceUpdate', {
      userName: 'Alice',
      isOnline: true,
    });
    expect(serverEmit).toHaveBeenNthCalledWith(2, 'presenceUpdate', {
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
