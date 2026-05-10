import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPasswordHash1704067201000 implements MigrationInterface {
  name = 'AddPasswordHash1704067201000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "password_hash" varchar(255)`
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" DROP COLUMN IF EXISTS "password_hash"`
    );
  }
}
