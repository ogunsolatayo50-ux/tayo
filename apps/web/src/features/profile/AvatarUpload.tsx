"use client";

import { useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { getStoredAccessToken } from "@/lib/auth-storage";
import { apiUrl } from "@/lib/api";

type UploadResponse = {
  avatarUrl: string;
};

export default function AvatarUpload() {
  const { user, updateUser } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function handleUpload() {
    if (!file || !user) return;

    try {
      setIsUploading(true);
      setErrorMessage("");

      const token = getStoredAccessToken();
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch(apiUrl("/users/avatar"), {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: formData,
      });

      const data = (await response.json()) as
        | UploadResponse
        | { message?: string };

      if (!response.ok) {
        setErrorMessage(
          typeof data === "object" && data && "message" in data
            ? data.message || "Could not upload avatar."
            : "Could not upload avatar.",
        );
        return;
      }

      updateUser({
        ...user,
        avatarUrl: (data as UploadResponse).avatarUrl,
      });

      setFile(null);
    } catch (error) {
      console.error(error);
      setErrorMessage("Could not connect to the server.");
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <div className="space-y-3">
      <input
        type="file"
        accept="image/*"
        onChange={(event) => setFile(event.target.files?.[0] || null)}
      />

      {errorMessage ? (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600">
          {errorMessage}
        </p>
      ) : null}

      <button
        type="button"
        onClick={handleUpload}
        disabled={!file || isUploading}
        className="rounded-xl bg-[#2A9FD6] px-4 py-2 text-white transition hover:bg-[#238fc1] disabled:opacity-70"
      >
        {isUploading ? "Uploading..." : "Upload Avatar"}
      </button>
    </div>
  );
}
