import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { DatabaseModule } from '../../database/database.module';
import { EmployeeAppraisalsController } from './employee-appraisals.controller';
import { EmployeeAppraisalsService } from './employee-appraisals.service';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [EmployeeAppraisalsController],
  providers: [EmployeeAppraisalsService],
  exports: [EmployeeAppraisalsService],
})
export class EmployeeAppraisalsModule {}
