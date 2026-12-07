import { Module } from '@nestjs/common';
import { ProfileController } from '../../profile';
import { AuthModule } from '../auth/auth.module';
import { ProfileService } from './profile.service';

@Module({ imports: [AuthModule], controllers: [ProfileController], providers: [ProfileService] })
export class ProfileModule {}
