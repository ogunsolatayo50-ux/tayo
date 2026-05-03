import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class UpdateUserProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  fullName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(24)
  @Matches(/^\+?[0-9\s\-().]*$/, {
    message: 'Phone number can only contain numbers and common phone symbols.',
  })
  phoneNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  @Matches(/^[a-zA-Z0-9_.]*$/, {
    message:
      'Username can only contain letters, numbers, underscores, and dots.',
  })
  username?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  bio?: string;
}
