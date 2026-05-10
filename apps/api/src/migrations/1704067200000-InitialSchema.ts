import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1704067200000 implements MigrationInterface {
  name = 'InitialSchema1704067200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create ENUM types
    await queryRunner.query(
      `CREATE TYPE "user_status_enum" AS ENUM('active', 'inactive', 'banned', 'pending')`
    );
    await queryRunner.query(
      `CREATE TYPE "chat_type_enum" AS ENUM('direct', 'group', 'channel')`
    );
    await queryRunner.query(
      `CREATE TYPE "message_type_enum" AS ENUM('text', 'image', 'video', 'audio', 'file', 'voice_message', 'location', 'reaction', 'system')`
    );
    await queryRunner.query(
      `CREATE TYPE "message_status_enum" AS ENUM('sending', 'sent', 'delivered', 'read', 'failed')`
    );
    await queryRunner.query(
      `CREATE TYPE "chat_member_role_enum" AS ENUM('owner', 'admin', 'moderator', 'member')`
    );

    // Users table
    await queryRunner.query(
      `CREATE TABLE "users" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "username" varchar(255) NOT NULL,
        "phone_number" varchar(20) NOT NULL UNIQUE,
        "first_name" varchar(255),
        "last_name" varchar(255),
        "bio" text,
        "avatar_url" varchar(255),
        "status" varchar(50) NOT NULL DEFAULT 'pending',
        "is_verified" boolean NOT NULL DEFAULT false,
        "verification_code" varchar(255),
        "verification_code_expires_at" timestamp,
        "public_key" text,
        "identity_key" text,
        "prekey_id" integer NOT NULL DEFAULT 0,
        "signed_prekey" text,
        "last_seen_at" timestamp,
        "notifications_enabled" boolean NOT NULL DEFAULT true,
        "device_token" varchar(255),
        "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      )`
    );

    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_users_phone_number" ON "users" ("phone_number")`
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_users_username" ON "users" ("username")`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_users_created_at" ON "users" ("created_at")`
    );

    // Chats table
    await queryRunner.query(
      `CREATE TABLE "chats" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "chat_type" varchar(50) NOT NULL,
        "name" varchar(255),
        "description" text,
        "avatar_url" varchar(255),
        "created_by_id" uuid,
        "is_encrypted" boolean NOT NULL DEFAULT false,
        "encryption_key" text,
        "message_count" integer NOT NULL DEFAULT 0,
        "last_message_at" timestamp,
        "last_message_preview" text,
        "is_archived" boolean NOT NULL DEFAULT false,
        "is_muted" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "FK_chats_created_by_id" FOREIGN KEY ("created_by_id") REFERENCES "users" ("id")
      )`
    );

    await queryRunner.query(
      `CREATE INDEX "IDX_chats_created_at" ON "chats" ("created_at")`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_chats_updated_at" ON "chats" ("updated_at")`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_chats_chat_type" ON "chats" ("chat_type")`
    );

    // Chat members table
    await queryRunner.query(
      `CREATE TABLE "chat_members" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "chat_id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "role" varchar(50) NOT NULL DEFAULT 'member',
        "custom_nickname" varchar(255),
        "custom_avatar_url" varchar(255),
        "last_read_at" timestamp,
        "last_read_message_id" uuid,
        "is_muted" boolean NOT NULL DEFAULT false,
        "is_blocked" boolean NOT NULL DEFAULT false,
        "joined_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "FK_chat_members_chat_id" FOREIGN KEY ("chat_id") REFERENCES "chats" ("id") ON DELETE CASCADE,
        CONSTRAINT "FK_chat_members_user_id" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE,
        UNIQUE ("chat_id", "user_id")
      )`
    );

    await queryRunner.query(
      `CREATE INDEX "IDX_chat_members_chat_id" ON "chat_members" ("chat_id")`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_chat_members_user_id" ON "chat_members" ("user_id")`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_chat_members_role" ON "chat_members" ("role")`
    );

    // Messages table
    await queryRunner.query(
      `CREATE TABLE "messages" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "chat_id" uuid NOT NULL,
        "sender_id" uuid NOT NULL,
        "message_type" varchar(50) NOT NULL,
        "content" text,
        "is_encrypted" boolean NOT NULL DEFAULT false,
        "media_url" varchar(255),
        "media_type" varchar(50),
        "media_size" bigint,
        "transcription" text,
        "status" varchar(50) NOT NULL DEFAULT 'sent',
        "read_at" timestamp,
        "edited_at" timestamp,
        "reply_to_id" uuid,
        "reaction_count" integer NOT NULL DEFAULT 0,
        "reply_count" integer NOT NULL DEFAULT 0,
        "metadata" jsonb,
        "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "FK_messages_chat_id" FOREIGN KEY ("chat_id") REFERENCES "chats" ("id") ON DELETE CASCADE,
        CONSTRAINT "FK_messages_sender_id" FOREIGN KEY ("sender_id") REFERENCES "users" ("id")
      )`
    );

    await queryRunner.query(
      `CREATE INDEX "IDX_messages_chat_id_created_at" ON "messages" ("chat_id", "created_at")`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_messages_sender_id" ON "messages" ("sender_id")`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_messages_created_at" ON "messages" ("created_at")`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_messages_message_type" ON "messages" ("message_type")`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_messages_status" ON "messages" ("status")`
    );

    // Reactions table
    await queryRunner.query(
      `CREATE TABLE "reactions" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "message_id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "emoji" varchar(10) NOT NULL,
        "created_at" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "FK_reactions_message_id" FOREIGN KEY ("message_id") REFERENCES "messages" ("id") ON DELETE CASCADE,
        CONSTRAINT "FK_reactions_user_id" FOREIGN KEY ("user_id") REFERENCES "users" ("id") ON DELETE CASCADE,
        UNIQUE ("message_id", "user_id", "emoji")
      )`
    );

    await queryRunner.query(
      `CREATE INDEX "IDX_reactions_message_id" ON "reactions" ("message_id")`
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_reactions_user_id" ON "reactions" ("user_id")`
    );

    // Create typeorm_migrations table for tracking
    await queryRunner.query(
      `CREATE TABLE IF NOT EXISTS "typeorm_migrations" (
        "id" SERIAL PRIMARY KEY,
        "timestamp" bigint NOT NULL,
        "name" varchar NOT NULL
      )`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop tables in reverse order of creation
    await queryRunner.query(`DROP TABLE IF EXISTS "typeorm_migrations"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "reactions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "messages"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "chat_members"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "chats"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "users"`);

    // Drop ENUM types
    await queryRunner.query(`DROP TYPE IF EXISTS "chat_member_role_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "message_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "message_type_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "chat_type_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "user_status_enum"`);
  }
}
