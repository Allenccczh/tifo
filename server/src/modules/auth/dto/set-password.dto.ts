import { IsNotEmpty, IsString, MinLength } from 'class-validator';

export class SetPasswordDto {
  /**
   * A fresh, single-use WeChat `phoneCode` obtained from an
   * `open-type="getPhoneNumber"` button for THIS operation. The server
   * exchanges it for the phone number and requires it to match the logged-in
   * user's bound phone. The deprecated `encryptedData`/`iv` path is
   * intentionally NOT accepted here (see #145): it relies on the weaker,
   * longer-lived `session_key` and is unfit for changing a password.
   */
  @IsString()
  @IsNotEmpty()
  phoneCode: string;

  // Matches the strength rule enforced by login/phone (PhoneLoginDto), so a
  // password set here can always be used to log in.
  @IsString()
  @IsNotEmpty()
  @MinLength(6, { message: '密码至少6位' })
  password: string;
}
