import {
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

class EncryptedMemberKeyDto {
  @IsString()
  @IsNotEmpty()
  userId!: string;

  @IsString()
  @IsNotEmpty()
  encryptedChatKey!: string;
}

export class CreateChatDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsBoolean()
  isGroup!: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  members?: string[];

  // ✅ THIS IS THE FIX
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => EncryptedMemberKeyDto)
  encryptedMemberKeys?: EncryptedMemberKeyDto[];
}
