import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../database/database.module';
import { JobOpeningsController } from './job-openings.controller';
import { JobOpeningsService } from './job-openings.service';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [JobOpeningsController],
  providers: [JobOpeningsService],
})
export class JobsModule {}