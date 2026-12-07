import { IsString } from 'class-validator';

export class RequestEmailCodeDto {
  @IsString({ message: 'ایمیل معتبر نیست.' })
  email!: string;
}
