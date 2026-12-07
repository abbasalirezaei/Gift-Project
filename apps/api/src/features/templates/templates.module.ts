import { Module } from '@nestjs/common';
import { AdminTemplatesController, PersonalTemplatesController, TemplatesController } from '../../templates';
import { AdminModule } from '../admin/admin.module';
import { AuthModule } from '../auth/auth.module';
import { TemplatesService } from './templates.service';

@Module({
  imports: [AuthModule, AdminModule],
  controllers: [TemplatesController, PersonalTemplatesController, AdminTemplatesController],
  providers: [TemplatesService],
})
export class TemplatesModule {}
