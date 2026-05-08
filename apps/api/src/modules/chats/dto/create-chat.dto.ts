import {
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
} from 'class-validator';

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
}
