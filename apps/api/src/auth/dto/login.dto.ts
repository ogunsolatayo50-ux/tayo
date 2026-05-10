import { IsString, IsNotEmpty } from 'class-validator';

export class LoginDto {
  /**
   * The identifier the user is logging in with — accepts either a phone
   * number (E.164) or a username.
   */
  @IsString()
  @IsNotEmpty()
  identifier: string;

  @IsString()
  @IsNotEmpty()
  password: string;
}
