"use client";

import { useRef, useState } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { useI18n } from "@/components/i18n/I18nProvider";
import { getStoredAccessToken } from "@/lib/auth-storage";
import { apiUrl } from "@/lib/api";

type UploadResponse = {
  avatarUrl: string;
};

export default function AvatarUpload() {
  const { user, updateUser } = useAuth();
  const { t } = useI18n();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isUploading, setIsUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function handleFileChange(file: File) {
    if (!user) {
      setErrorMessage(t("avatar.userNotFound"));
      return;
    }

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
            ? data.message || t("avatar.uploadFailed")
            : t("avatar.uploadFailed"),
        );
        return;
      }

      updateUser({
        ...user,
        avatarUrl: (data as UploadResponse).avatarUrl,
      });
    } catch (error) {
      console.error(error);
      setErrorMessage(t("avatar.uploadFailed"));
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <div className="space-y-3">
      <input
        id="avatarInput"
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) {
            void handleFileChange(file);
          }
        }}
      />

      {errorMessage ? (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-600">
          {errorMessage}
        </p>
      ) : null}

      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        className="rounded-xl bg-[#2A9FD6] px-4 py-2 text-white transition hover:bg-[#238fc1] disabled:opacity-70"
        disabled={isUploading}
      >
        {isUploading ? t("common.uploading") : t("common.changeAvatar")}
      </button>
    </div>
  );
}
