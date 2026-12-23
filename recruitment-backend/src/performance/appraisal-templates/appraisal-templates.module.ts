import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { DatabaseModule } from '../../database/database.module';
import { AppraisalTemplatesController } from './appraisal-templates.controller';
import { AppraisalTemplatesService } from './appraisal-templates.service';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [AppraisalTemplatesController],
  providers: [AppraisalTemplatesService],
  exports: [AppraisalTemplatesService],
})
export class AppraisalTemplatesModule {}
