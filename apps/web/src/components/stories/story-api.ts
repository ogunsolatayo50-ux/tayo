import { apiFetch } from "@/lib/api";
import { StoriesResponse } from "./story-types";

async function readJsonSafely(response: Response) {
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

function getApiErrorMessage(data: unknown, fallbackMessage: string) {
  if (!data || typeof data !== "object" || !("message" in data)) {
    return fallbackMessage;
  }

  const message = (data as { message?: string | string[] }).message;

  if (Array.isArray(message)) {
    return message.join(", ");
  }

  if (typeof message === "string") {
    return message;
  }

  return fallbackMessage;
}

export async function fetchStories() {
  const response = await apiFetch("/stories", {
    auth: true,
  });

  const data = await readJsonSafely(response);

  if (!response.ok) {
    throw new Error(getApiErrorMessage(data, "Could not load stories."));
  }

  return data as StoriesResponse;
}

export async function createStory(data: { file: File; caption: string }) {
  const formData = new FormData();
  formData.append("file", data.file);

  if (data.caption.trim()) {
    formData.append("caption", data.caption.trim());
  }

  const response = await apiFetch("/stories", {
    method: "POST",
    auth: true,
    body: formData,
  });

  const responseData = await readJsonSafely(response);

  if (!response.ok) {
    throw new Error(
      getApiErrorMessage(responseData, "Could not create story."),
    );
  }

  return responseData;
}

export async function markStoryViewed(storyId: string) {
  const response = await apiFetch(`/stories/${storyId}/view`, {
    method: "POST",
    auth: true,
  });

  const data = await readJsonSafely(response);

  if (!response.ok) {
    throw new Error(getApiErrorMessage(data, "Could not mark story viewed."));
  }

  return data;
}

export async function deleteStory(storyId: string) {
  const response = await apiFetch(`/stories/${storyId}`, {
    method: "DELETE",
    auth: true,
  });

  const data = await readJsonSafely(response);

  if (!response.ok) {
    throw new Error(getApiErrorMessage(data, "Could not delete story."));
  }

  return data;
}

export async function loadStoryImage(mediaUrl: string) {
  const response = await apiFetch(mediaUrl, {
    auth: true,
  });

  if (!response.ok) {
    throw new Error("Could not load story image.");
  }

  return URL.createObjectURL(await response.blob());
}
