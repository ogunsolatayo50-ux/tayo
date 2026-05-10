import {
  IsString,
  IsOptional,
  IsEnum,
  IsBoolean,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { MessageType } from '../../entities';

export class SendMessageDto {
  @IsOptional()
  @IsEnum(MessageType)
  message_type?: MessageType;

  @IsString()
  @MaxLength(50000)
  content: string;

  @IsOptional()
  @IsBoolean()
  is_encrypted?: boolean;

  @IsOptional()
  @IsString()
  media_url?: string;

  @IsOptional()
  @IsString()
  media_type?: string;

  @IsOptional()
  @IsUUID()
  reply_to_id?: string;
}
