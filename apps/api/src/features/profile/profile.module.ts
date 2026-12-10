import { Module } from '@nestjs/common';
import { ProfileController } from '../../profile';
import { WalletController } from '../../wallet';
import { AuthModule } from '../auth/auth.module';
import { ProfileService } from './profile.service';

@Module({ imports: [AuthModule], controllers: [ProfileController, WalletController], providers: [ProfileService] })
export class ProfileModule {}
