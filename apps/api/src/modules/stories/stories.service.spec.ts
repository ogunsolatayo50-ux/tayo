import { PrismaService } from '../../prisma/prisma.service';
import { MediaStorageService } from '../media/media-storage.service';
import { StoriesService } from './stories.service';

type StoryUpdateArg = {
  where: {
    id: string;
  };
  data: {
    deletedAt: Date;
  };
};

function createService() {
  const dbError = new Error('story create failed');
  const deleteStoryFileBestEffort = jest.fn().mockResolvedValue(undefined);
  const storeStoryImage = jest.fn().mockResolvedValue({
    url: 'http://localhost:4000/media/stories/story-1.webp',
    storageKey: 'story-1.webp',
    fileName: 'story.png',
    mimeType: 'image/webp',
    size: 123,
    mediaType: 'image',
  });

  const prisma = {
    story: {
      create: jest.fn().mockRejectedValue(dbError),
    },
  } as unknown as PrismaService;

  const mediaStorageService = {
    deleteStoryFileBestEffort,
    storeStoryImage,
  } as unknown as MediaStorageService;

  const service = new StoriesService(prisma, mediaStorageService);

  return {
    dbError,
    deleteStoryFileBestEffort,
    service,
  };
}

function createDeleteService(options?: { cleanupFails?: boolean }) {
  const deleteStoryFileBestEffort = jest.fn<Promise<void>, [string]>();
  const deletedStory = {
    id: 'story-1',
    ownerId: 'user-1',
    deletedAt: new Date(),
  };

  deleteStoryFileBestEffort.mockImplementation(() => {
    if (options?.cleanupFails) {
      return Promise.reject(new Error('cleanup failed'));
    }

    return Promise.resolve(undefined);
  });

  const storyUpdate = jest
    .fn<Promise<typeof deletedStory>, [StoryUpdateArg]>()
    .mockResolvedValue(deletedStory);
  const prisma = {
    story: {
      findFirst: jest.fn().mockResolvedValue({
        ownerId: 'user-1',
        mediaStorageKey: 'story-1.webp',
      }),
      update: storyUpdate,
    },
  } as unknown as PrismaService;

  const mediaStorageService = {
    deleteStoryFileBestEffort,
  } as unknown as MediaStorageService;

  const service = new StoriesService(prisma, mediaStorageService);

  return {
    deletedStory,
    deleteStoryFileBestEffort,
    service,
    storyUpdate,
  };
}

describe('StoriesService', () => {
  it('deletes a newly stored file best-effort when story row creation fails', async () => {
    const { dbError, deleteStoryFileBestEffort, service } = createService();

    await expect(
      service.create({
        currentUserId: 'user-1',
        file: {
          originalname: 'story.png',
          mimetype: 'image/png',
          size: 123,
          buffer: Buffer.from('image'),
        },
      }),
    ).rejects.toBe(dbError);

    expect(deleteStoryFileBestEffort).toHaveBeenCalledWith('story-1.webp');
  });

  it('preserves the original DB error if story media cleanup fails', async () => {
    const { dbError, deleteStoryFileBestEffort, service } = createService();
    const consoleError = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);

    deleteStoryFileBestEffort.mockRejectedValueOnce(
      new Error('cleanup failed'),
    );

    await expect(
      service.create({
        currentUserId: 'user-1',
        file: {
          originalname: 'story.png',
          mimetype: 'image/png',
          size: 123,
          buffer: Buffer.from('image'),
        },
      }),
    ).rejects.toBe(dbError);

    consoleError.mockRestore();
  });

  it('deletes media file best-effort after a story is marked deleted', async () => {
    const { deletedStory, deleteStoryFileBestEffort, service, storyUpdate } =
      createDeleteService();

    await expect(
      service.delete({
        storyId: 'story-1',
        currentUserId: 'user-1',
      }),
    ).resolves.toBe(deletedStory);

    const updateArg = storyUpdate.mock.calls[0][0];

    expect(updateArg.data.deletedAt).toBeInstanceOf(Date);
    expect(deleteStoryFileBestEffort).toHaveBeenCalledWith('story-1.webp');
    expect(storyUpdate.mock.invocationCallOrder[0]).toBeLessThan(
      deleteStoryFileBestEffort.mock.invocationCallOrder[0],
    );
  });

  it('preserves deleted story response if deleted media cleanup fails', async () => {
    const { deletedStory, deleteStoryFileBestEffort, service } =
      createDeleteService({
        cleanupFails: true,
      });
    const consoleError = jest
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);

    await expect(
      service.delete({
        storyId: 'story-1',
        currentUserId: 'user-1',
      }),
    ).resolves.toBe(deletedStory);

    expect(deleteStoryFileBestEffort).toHaveBeenCalledWith('story-1.webp');
    expect(consoleError).toHaveBeenCalledWith(
      'Could not clean up deleted story media:',
      expect.any(Error),
    );
    consoleError.mockRestore();
  });
});
