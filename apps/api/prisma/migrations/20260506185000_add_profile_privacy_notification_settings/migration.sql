-- AlterTable
ALTER TABLE "UserSettings"
ADD COLUMN "notificationsEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "messagePreviewEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "notificationSound" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "lastSeenPrivacy" TEXT NOT NULL DEFAULT 'contacts',
ADD COLUMN "profilePhotoPrivacy" TEXT NOT NULL DEFAULT 'everyone',
ADD COLUMN "readReceiptsEnabled" BOOLEAN NOT NULL DEFAULT true;
