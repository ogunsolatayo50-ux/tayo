import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CallsService } from './calls.service';

function createCallSession(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'session-1',
    callId: 'call-1',
    chatId: 'chat-1',
    callerId: 'user-a',
    receiverId: 'user-b',
    callType: 'voice',
    status: 'ringing',
    startedAt: null,
    endedAt: null,
    expiresAt: new Date(Date.now() + 60_000),
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function firstCallArg<T>(mock: { mock: { calls: unknown[][] } }) {
  return mock.mock.calls[0]?.[0] as T;
}

function createService() {
  const findMany = jest
    .fn()
    .mockResolvedValue([{ userId: 'user-a' }, { userId: 'user-b' }]);
  const create = jest.fn();
  const findUnique = jest.fn();
  const update = jest.fn();

  const prisma = {
    chatMember: {
      findMany,
    },
    callSession: {
      create,
      findUnique,
      update,
    },
  } as unknown as PrismaService;

  const service = new CallsService(prisma);

  return {
    create,
    findMany,
    findUnique,
    service,
    update,
  };
}

describe('CallsService', () => {
  it('creates a new call session when the call ID has not been used', async () => {
    const { create, findUnique, service } = createService();
    const createdSession = createCallSession();

    findUnique.mockResolvedValue(null);
    create.mockResolvedValue(createdSession);

    await expect(
      service.createSession({
        callId: 'call-1',
        chatId: 'chat-1',
        callerId: 'user-a',
        receiverId: 'user-b',
        callType: 'voice',
      }),
    ).resolves.toBe(createdSession);

    expect(
      firstCallArg<{ data: Record<string, unknown> }>(create),
    ).toMatchObject({
      data: {
        callId: 'call-1',
        chatId: 'chat-1',
        callerId: 'user-a',
        receiverId: 'user-b',
        callType: 'voice',
        status: 'ringing',
      },
    });
  });

  it('allows an idempotent retry for the same unexpired ringing call', async () => {
    const { create, findUnique, service } = createService();
    const existingSession = createCallSession();

    findUnique.mockResolvedValue(existingSession);

    await expect(
      service.createSession({
        callId: 'call-1',
        chatId: 'chat-1',
        callerId: 'user-a',
        receiverId: 'user-b',
        callType: 'voice',
      }),
    ).resolves.toBe(existingSession);

    expect(create).not.toHaveBeenCalled();
  });

  it('rejects reuse of a closed call ID', async () => {
    const { findUnique, service } = createService();

    findUnique.mockResolvedValue(
      createCallSession({
        status: 'ended',
        endedAt: new Date(),
      }),
    );

    await expect(
      service.createSession({
        callId: 'call-1',
        chatId: 'chat-1',
        callerId: 'user-a',
        receiverId: 'user-b',
        callType: 'voice',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('marks expired ringing calls and rejects further signaling', async () => {
    const { findUnique, service, update } = createService();
    const expiredSession = createCallSession({
      expiresAt: new Date(Date.now() - 1_000),
    });

    findUnique.mockResolvedValue(expiredSession);
    update.mockResolvedValue(
      createCallSession({
        status: 'expired',
        endedAt: new Date(),
      }),
    );

    await expect(
      service.getSignalableSessionForUser('call-1', 'user-a', 'call:ring'),
    ).rejects.toThrow(BadRequestException);

    const updateArgs = firstCallArg<{
      where: { callId: string };
      data: { status: string; endedAt: Date };
    }>(update);

    expect(updateArgs.where.callId).toBe('call-1');
    expect(updateArgs.data.status).toBe('expired');
    expect(updateArgs.data.endedAt).toBeInstanceOf(Date);
  });

  it('rejects accepted calls past expiresAt for signaling', async () => {
    const { findUnique, service, update } = createService();

    findUnique.mockResolvedValue(
      createCallSession({
        status: 'accepted',
        startedAt: new Date(Date.now() - 3_600_000),
        expiresAt: new Date(Date.now() - 1_000),
      }),
    );
    update.mockResolvedValue(
      createCallSession({
        status: 'expired',
        endedAt: new Date(),
      }),
    );

    await expect(
      service.getSignalableSessionForUser(
        'call-1',
        'user-a',
        'call:ice-candidate',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('enforces receiver-only answer signaling', async () => {
    const { findUnique, service } = createService();

    findUnique.mockResolvedValue(
      createCallSession({
        status: 'accepted',
      }),
    );

    await expect(
      service.getSignalableSessionForUser('call-1', 'user-a', 'call:answer'),
    ).rejects.toThrow(ForbiddenException);
  });
});
