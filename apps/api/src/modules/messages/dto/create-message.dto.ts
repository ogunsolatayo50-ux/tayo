import { IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class CreateMessageDto {
  @IsString()
  @IsNotEmpty()
  chatId!: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  content?: string;

  @IsOptional()
  @IsString()
  @IsIn(['text', 'call'])
  type?: 'text' | 'call';

  @IsOptional()
  @IsString()
  sender?: string;
}
