import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { DatabaseModule } from '../../database/database.module';
import { KraItemsController } from './kra-items.controller';
import { KraItemsService } from './kra-items.service';

@Module({
  imports: [DatabaseModule, AuthModule],
  controllers: [KraItemsController],
  providers: [KraItemsService],
  exports: [KraItemsService],
})
export class KraItemsModule {}
