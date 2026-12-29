import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { DatabaseModule } from '../../database/database.module';
import { AppraisalTemplatesModule } from '../appraisal-templates/appraisal-templates.module';
import { AppraisalCyclesController } from './appraisal-cycles.controller';
import { AppraisalCyclesService } from './appraisal-cycles.service';

@Module({
  imports: [DatabaseModule, AuthModule, AppraisalTemplatesModule],
  controllers: [AppraisalCyclesController],
  providers: [AppraisalCyclesService],
  exports: [AppraisalCyclesService],
})
export class AppraisalCyclesModule {}
