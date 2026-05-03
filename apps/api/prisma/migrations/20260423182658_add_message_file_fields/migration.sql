/*
  Warnings:

  - You are about to drop the column `attachmentName` on the `Message` table. All the data in the column will be lost.
  - You are about to drop the column `attachmentSize` on the `Message` table. All the data in the column will be lost.
  - You are about to drop the column `attachmentType` on the `Message` table. All the data in the column will be lost.
  - You are about to drop the column `attachmentUrl` on the `Message` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Message" DROP COLUMN "attachmentName",
DROP COLUMN "attachmentSize",
DROP COLUMN "attachmentType",
DROP COLUMN "attachmentUrl",
ADD COLUMN     "fileName" TEXT,
ADD COLUMN     "type" TEXT NOT NULL DEFAULT 'text';
