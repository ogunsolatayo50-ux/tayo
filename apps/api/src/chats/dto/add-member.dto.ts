import { IsUUID, IsOptional, IsEnum } from 'class-validator';
import { ChatMemberRole } from '../../entities';

export class AddMemberDto {
  @IsUUID()
  user_id: string;

  @IsOptional()
  @IsEnum(ChatMemberRole)
  role?: ChatMemberRole;
}
