import { Allow, IsString } from 'class-validator';

export class RequestEmailCodeDto {
  @IsString({ message: 'ایمیل معتبر نیست.' })
  email!: string;
}

export class RegistrationRequestDto extends RequestEmailCodeDto {
  // The registration handler validates both fields after normalizing the email.
  @Allow()
  displayName?: unknown;

  @Allow()
  password?: unknown;
}
