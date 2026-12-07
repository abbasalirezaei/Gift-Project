import { IsString } from 'class-validator';

export const invalidDisplayName = 'نام باید بین ۱ تا ۱۰۰ نویسه باشد.';

export class UpdateProfileDto {
  @IsString({ message: invalidDisplayName })
  displayName!: string;
}
