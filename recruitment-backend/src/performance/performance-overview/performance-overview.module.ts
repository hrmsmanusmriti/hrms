import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { DatabaseModule } from '../../database/database.module';
import { KraTemplatesModule } from '../kra-templates/kra-templates.module';
import { PerformanceOverviewController } from './performance-overview.controller';
import { PerformanceOverviewService } from './performance-overview.service';

@Module({
  imports: [DatabaseModule, AuthModule, KraTemplatesModule],
  controllers: [PerformanceOverviewController],
  providers: [PerformanceOverviewService],
  exports: [PerformanceOverviewService],
})
export class PerformanceOverviewModule {}
