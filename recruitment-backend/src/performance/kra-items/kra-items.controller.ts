import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { RequireRoles } from '../../auth/auth.guards';
import { SaveKraItemPayload } from '../performance.types';
import { KraItemsService } from './kra-items.service';

@Controller('performance/kra-items')
export class KraItemsController {
  constructor(private readonly kraItemsService: KraItemsService) {}

  @RequireRoles('HR_ADMIN', 'ADMIN', 'DEPT_MANAGER')
  @Get()
  listKraItems(
    @Query('search') search?: string,
    @Query('role') role?: string,
    @Query('designationId') designationId?: string,
    @Query('department') department?: string,
    @Query('status') status?: string,
  ) {
    return this.kraItemsService.listKraItems({
      search,
      role,
      designationId,
      department,
      status,
    });
  }

  @RequireRoles('HR_ADMIN', 'ADMIN', 'DEPT_MANAGER')
  @Get(':id')
  getKraItem(@Param('id', ParseIntPipe) id: number) {
    return this.kraItemsService.getKraItemById(id);
  }

  @RequireRoles('HR_ADMIN', 'ADMIN')
  @Post()
  createKraItem(@Req() req: any, @Body() body: SaveKraItemPayload) {
    return this.kraItemsService.createKraItem(req.user, body);
  }

  @RequireRoles('HR_ADMIN', 'ADMIN')
  @Patch(':id')
  updateKraItem(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: SaveKraItemPayload,
  ) {
    return this.kraItemsService.updateKraItem(req.user, id, body);
  }

  @RequireRoles('HR_ADMIN', 'ADMIN')
  @Delete(':id')
  deleteKraItem(@Param('id', ParseIntPipe) id: number) {
    return this.kraItemsService.deleteKraItem(id);
  }
}
