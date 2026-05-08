export type StoryOwner = {
  id: string;
  fullName: string;
  avatarUrl?: string | null;
  settings?: {
    profileFrameStyle?: string | null;
  } | null;
};

export type StoryItem = {
  id: string;
  mediaUrl: string;
  mediaType: string;
  mimeType?: string | null;
  fileName?: string | null;
  size?: number | null;
  caption?: string | null;
  createdAt: string;
  expiresAt: string;
  isViewed: boolean;
  isOwnStory: boolean;
};

export type StoryGroup = {
  owner: StoryOwner;
  stories: StoryItem[];
  hasUnviewed: boolean;
  latestStoryAt?: string | null;
  isOwnGroup: boolean;
};

export type StoriesResponse = {
  groups: StoryGroup[];
};
