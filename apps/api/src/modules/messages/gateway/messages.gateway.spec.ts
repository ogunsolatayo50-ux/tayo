import { JwtService } from '@nestjs/jwt';
import { Socket } from 'socket.io';
import { PrismaService } from '../../../prisma/prisma.service';
import {
  CallsService,
  type CallSignalEventName,
} from '../../calls/calls.service';
import { getJwtSecret } from '../../auth/jwt.config';
import { MessagesGateway } from './messages.gateway';

type JwtVerify = (
  token: string,
  options: { secret: string },
) => Promise<Record<string, unknown>>;

type TestSocket = Socket & {
  userId?: string;
  fullName?: string;
  disconnect: jest.Mock<void, [boolean?]>;
  emit: jest.Mock<void, [string, unknown?]>;
  join: jest.Mock<void, [string]>;
  leave: jest.Mock<void, [string]>;
  to: jest.Mock<{ emit: jest.Mock<void, [string, unknown?]> }, [string]>;
};

function createGateway() {
  const verifyAsync = jest
    .fn<ReturnType<JwtVerify>, Parameters<JwtVerify>>()
    .mockResolvedValue({
      sub: 'user-a',
      fullName: 'Alice',
    });

  const chatMemberFindUnique = jest.fn<Promise<unknown>, [unknown]>();
  const prisma = {
    chatMember: {
      findUnique: chatMemberFindUnique,
    },
  } as unknown as PrismaService;

  const getSignalableSessionForUser = jest.fn<
    Promise<unknown>,
    [string, string, CallSignalEventName]
  >();
  getSignalableSessionForUser.mockResolvedValue({
    callId: 'call-1',
    chatId: 'chat-1',
    callerId: 'user-a',
    receiverId: 'user-b',
    callType: 'voice',
    status: 'ringing',
  });

  const callsService = {
    getSignalableSessionForUser,
  } as unknown as CallsService;

  const gateway = new MessagesGateway(
    { verifyAsync } as unknown as JwtService,
    prisma,
    callsService,
  );

  const roomEmit = jest.fn<void, [string, unknown?]>();
  const serverEmit = jest.fn<void, [string, unknown?]>();
  const serverTo = jest.fn<{ emit: typeof roomEmit }, [string]>(() => ({
    emit: roomEmit,
  }));

  gateway.server = {
    emit: serverEmit,
    to: serverTo,
  } as never;

  return {
    chatMemberFindUnique,
    gateway,
    getSignalableSessionForUser,
    roomEmit,
    serverEmit,
    serverTo,
    verifyAsync,
  };
}

function createSocket(socketId = 'socket-1') {
  const socketEmit = jest.fn<void, [string, unknown?]>();
  const toEmit = jest.fn<void, [string, unknown?]>();
  const socketJoin = jest.fn<void, [string]>();
  const socketLeave = jest.fn<void, [string]>();
  const socketDisconnect = jest.fn<void, [boolean?]>();
  const socketTo = jest.fn<{ emit: typeof toEmit }, [string]>(() => ({
    emit: toEmit,
  }));

  const socket = {
    id: socketId,
    handshake: {
      auth: {
        token: 'jwt-token',
      },
      headers: {},
      query: {},
    },
    disconnect: socketDisconnect,
    emit: socketEmit,
    join: socketJoin,
    leave: socketLeave,
    to: socketTo,
  } as unknown as TestSocket;

  return {
    socket,
    socketDisconnect,
    socketEmit,
    socketJoin,
    socketLeave,
    socketTo,
    toEmit,
  };
}

describe('MessagesGateway', () => {
  it('authenticates sockets with the JWT handshake token and joins the user room', async () => {
    const { gateway, verifyAsync } = createGateway();
    const { socket, socketJoin } = createSocket();

    await gateway.handleConnection(socket);

    expect(verifyAsync).toHaveBeenCalledWith('jwt-token', {
      secret: getJwtSecret(),
    });
    expect(socket.userId).toBe('user-a');
    expect(socket.fullName).toBe('Alice');
    expect(socketJoin).toHaveBeenCalledWith('user:user-a');
    expect(gateway.getConnectedUserCount()).toBe(1);
  });

  it('accepts bearer tokens from the socket authorization header', async () => {
    const { gateway, verifyAsync } = createGateway();
    const { socket } = createSocket();
    socket.handshake.auth = {};
    socket.handshake.headers.authorization = 'Bearer header-token';

    await gateway.handleConnection(socket);

    expect(verifyAsync).toHaveBeenCalledWith('header-token', {
      secret: getJwtSecret(),
    });
  });

  it('rejects missing socket JWTs without joining a user room', async () => {
    const { gateway, verifyAsync } = createGateway();
    const { socket, socketDisconnect, socketEmit, socketJoin } = createSocket();
    socket.handshake.auth = {};

    await gateway.handleConnection(socket);

    expect(verifyAsync).not.toHaveBeenCalled();
    expect(socketEmit).toHaveBeenCalledWith('error', {
      message: 'Authentication required',
    });
    expect(socketDisconnect).toHaveBeenCalledWith(true);
    expect(socketJoin).not.toHaveBeenCalled();
  });

  it('rejects invalid or expired socket JWTs', async () => {
    const { gateway, verifyAsync } = createGateway();
    const { socket, socketDisconnect, socketEmit, socketJoin } = createSocket();
    verifyAsync.mockRejectedValueOnce(new Error('jwt expired'));

    await gateway.handleConnection(socket);

    expect(socketEmit).toHaveBeenCalledWith('error', {
      message: 'Invalid or expired token',
    });
    expect(socketDisconnect).toHaveBeenCalledWith(true);
    expect(socketJoin).not.toHaveBeenCalled();
  });

  it('rejects JWTs with an invalid payload shape', async () => {
    const { gateway, verifyAsync } = createGateway();
    const { socket, socketDisconnect, socketEmit } = createSocket();
    verifyAsync.mockResolvedValueOnce({});

    await gateway.handleConnection(socket);

    expect(socketEmit).toHaveBeenCalledWith('error', {
      message: 'Invalid or expired token',
    });
    expect(socketDisconnect).toHaveBeenCalledWith(true);
  });

  it('removes connected socket state on disconnect', async () => {
    const { gateway } = createGateway();
    const { socket } = createSocket();

    await gateway.handleConnection(socket);
    gateway.handleDisconnect(socket);

    expect(gateway.getConnectedUserCount()).toBe(0);
  });

  it('does not emit global presence updates on connection or disconnect', async () => {
    const { gateway, serverEmit } = createGateway();
    const { socket } = createSocket();

    await gateway.handleConnection(socket);
    gateway.handleDisconnect(socket);

    expect(serverEmit).not.toHaveBeenCalled();
  });

  it('checks membership before joining chat rooms', async () => {
    const { chatMemberFindUnique, gateway } = createGateway();
    const { socket, socketJoin } = createSocket();
    socket.userId = 'user-a';
    chatMemberFindUnique.mockResolvedValueOnce({ id: 'member-1' });

    await expect(
      gateway.handleJoinChat(socket, { chatId: 'chat-1' }),
    ).resolves.toEqual({ joined: 'chat-1' });

    expect(chatMemberFindUnique).toHaveBeenCalledWith({
      where: { chatId_userId: { chatId: 'chat-1', userId: 'user-a' } },
    });
    expect(socketJoin).toHaveBeenCalledWith('chat:chat-1');
  });

  it('rejects joinChat when the authenticated user is not a member', async () => {
    const { chatMemberFindUnique, gateway } = createGateway();
    const { socket, socketJoin } = createSocket();
    socket.userId = 'user-a';
    chatMemberFindUnique.mockResolvedValueOnce(null);

    await expect(
      gateway.handleJoinChat(socket, { chatId: 'chat-1' }),
    ).rejects.toThrow('Not a member of this chat');
    expect(socketJoin).not.toHaveBeenCalled();
  });

  it('requires authentication before joining chat rooms', async () => {
    const { chatMemberFindUnique, gateway } = createGateway();
    const { socket, socketJoin } = createSocket();

    await expect(
      gateway.handleJoinChat(socket, { chatId: 'chat-1' }),
    ).rejects.toThrow('Not authenticated');
    expect(chatMemberFindUnique).not.toHaveBeenCalled();
    expect(socketJoin).not.toHaveBeenCalled();
  });

  it('leaves chat rooms by current chatId payload shape', () => {
    const { gateway } = createGateway();
    const { socket, socketLeave } = createSocket();
    socket.userId = 'user-a';

    expect(gateway.handleLeaveChat(socket, { chatId: 'chat-1' })).toEqual({
      left: 'chat-1',
    });
    expect(socketLeave).toHaveBeenCalledWith('chat:chat-1');
  });

  it('derives typing identity from the authenticated socket user', () => {
    const { gateway } = createGateway();
    const { socket, socketTo, toEmit } = createSocket();
    socket.userId = 'user-a';
    socket.fullName = 'Alice';

    gateway.handleTyping(socket, {
      chatId: 'chat-1',
      isTyping: true,
    });

    expect(socketTo).toHaveBeenCalledWith('chat:chat-1');
    expect(toEmit).toHaveBeenCalledWith('userTyping', {
      userId: 'user-a',
      fullName: 'Alice',
      isTyping: true,
    });
  });

  it('sanitizes call signaling sender before forwarding', async () => {
    const { gateway, getSignalableSessionForUser, roomEmit, serverTo } =
      createGateway();
    const { socket } = createSocket();
    socket.userId = 'user-a';
    socket.fullName = 'Alice';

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
    });
  });

  it('does not forward stale call signals rejected by the call service', async () => {
    const { gateway, getSignalableSessionForUser, roomEmit, serverTo } =
      createGateway();
    const { socket, socketEmit } = createSocket();
    socket.userId = 'user-a';
    socket.fullName = 'Alice';
    getSignalableSessionForUser.mockRejectedValueOnce(
      new Error('Call is no longer active for this signal.'),
    );

    await gateway.handleCallOffer(socket, {
      chatId: 'chat-1',
      callId: 'call-1',
      callType: 'voice',
      toUserId: 'user-b',
      signal: { sdp: 'offer' },
    });

    expect(socketEmit).toHaveBeenCalledWith('call:error', {
      message: 'Call session invalid or expired.',
    });
    expect(serverTo).not.toHaveBeenCalled();
    expect(roomEmit).not.toHaveBeenCalled();
  });

  it('forwards reject and end signals after call session authorization', async () => {
    const { gateway, getSignalableSessionForUser, roomEmit, serverTo } =
      createGateway();
    const { socket } = createSocket();
    socket.userId = 'user-a';
    socket.fullName = 'Alice';

    await gateway.handleCallReject(socket, {
      chatId: 'chat-1',
      callId: 'call-1',
      callType: 'voice',
      toUserId: 'user-b',
      reason: 'declined',
    });
    await gateway.handleCallEnd(socket, {
      chatId: 'chat-1',
      callId: 'call-1',
      callType: 'voice',
      toUserId: 'user-b',
    });

    expect(getSignalableSessionForUser).toHaveBeenCalledWith(
      'call-1',
      'user-a',
      'call:reject',
    );
    expect(getSignalableSessionForUser).toHaveBeenCalledWith(
      'call-1',
      'user-a',
      'call:end',
    );
    expect(serverTo).toHaveBeenCalledWith('user:user-b');
    expect(roomEmit).toHaveBeenCalledWith('call:reject', {
      chatId: 'chat-1',
      callId: 'call-1',
      callType: 'voice',
      fromUserId: 'user-a',
      fromUserName: 'Alice',
      toUserId: 'user-b',
      reason: 'declined',
    });
    expect(roomEmit).toHaveBeenCalledWith('call:end', {
      chatId: 'chat-1',
      callId: 'call-1',
      callType: 'voice',
      fromUserId: 'user-a',
      fromUserName: 'Alice',
      toUserId: 'user-b',
    });
  });
});
