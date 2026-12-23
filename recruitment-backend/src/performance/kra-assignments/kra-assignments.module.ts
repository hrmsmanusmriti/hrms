import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { DatabaseModule } from '../../database/database.module';
import { KraAssignmentsController } from './kra-assignments.controller';
import { KraAssignmentsService } from './kra-assignments.service';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [KraAssignmentsController],
  providers: [KraAssignmentsService],
  exports: [KraAssignmentsService],
})
export class KraAssignmentsModule {}
