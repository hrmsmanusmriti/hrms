import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { DatabaseModule } from '../../database/database.module';
import { KraTemplatesController } from './kra-templates.controller';
import { KraTemplatesService } from './kra-templates.service';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [KraTemplatesController],
  providers: [KraTemplatesService],
  exports: [KraTemplatesService],
})
export class KraTemplatesModule {}
