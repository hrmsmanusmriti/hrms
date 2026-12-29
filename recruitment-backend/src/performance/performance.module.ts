import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../database/database.module';
import { AppraisalCyclesModule } from './appraisal-cycles/appraisal-cycles.module';
import { AppraisalTemplatesModule } from './appraisal-templates/appraisal-templates.module';
import { EmployeeAppraisalsModule } from './employee-appraisals/employee-appraisals.module';
import { KraAssignmentsModule } from './kra-assignments/kra-assignments.module';
import { KraItemsModule } from './kra-items/kra-items.module';
import { KraTemplatesModule } from './kra-templates/kra-templates.module';
import { PerformanceOverviewModule } from './performance-overview/performance-overview.module';
import { PerformanceSeedService } from './performance-seed.service';

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    KraItemsModule,
    KraTemplatesModule,
    PerformanceOverviewModule,
    KraAssignmentsModule,
    AppraisalTemplatesModule,
    AppraisalCyclesModule,
    EmployeeAppraisalsModule,
  ],
  providers: [PerformanceSeedService],
  exports: [
    KraItemsModule,
    KraTemplatesModule,
    PerformanceOverviewModule,
    KraAssignmentsModule,
    AppraisalTemplatesModule,
    AppraisalCyclesModule,
    EmployeeAppraisalsModule,
  ],
})
export class PerformanceModule {}
