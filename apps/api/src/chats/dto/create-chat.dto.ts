import {
  IsString,
  IsOptional,
  IsEnum,
  IsArray,
  ArrayMinSize,
  IsUUID,
  IsBoolean,
  MaxLength,
} from 'class-validator';
import { ChatType } from '../../entities';

export class CreateChatDto {
  @IsEnum(ChatType)
  chat_type: ChatType;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsOptional()
  @IsString()
  avatar_url?: string;

  @IsOptional()
  @IsBoolean()
  is_encrypted?: boolean;

  /**
   * IDs of users to add to the chat (excluding the creator).
   * For DIRECT chats, exactly one ID is required.
   * For GROUP/CHANNEL chats, may be empty (members can be added later).
   */
  @IsArray()
  @ArrayMinSize(0)
  @IsUUID('all', { each: true })
  member_ids: string[];
}
