import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { RequireRoles } from '../../auth/auth.guards';
import {
  CreateAppraisalCyclePayload,
  LaunchCyclePayload,
  UpdateAppraisalCyclePayload,
} from '../performance.types';
import { AppraisalCyclesService } from './appraisal-cycles.service';

@Controller('performance/cycles')
export class AppraisalCyclesController {
  constructor(private readonly appraisalCyclesService: AppraisalCyclesService) {}

  @RequireRoles('HR_ADMIN', 'ADMIN', 'DEPT_MANAGER')
  @Get()
  listCycles(@Query('status') status?: string) {
    return this.appraisalCyclesService.listCycles({ status });
  }

  @RequireRoles('HR_ADMIN', 'ADMIN', 'DEPT_MANAGER')
  @Get(':id')
  getCycle(@Param('id', ParseIntPipe) id: number) {
    return this.appraisalCyclesService.getCycleById(id);
  }

  @RequireRoles('HR_ADMIN', 'ADMIN')
  @Post()
  createCycle(@Req() req: any, @Body() body: CreateAppraisalCyclePayload) {
    return this.appraisalCyclesService.createCycle(req.user, body);
  }

  @RequireRoles('HR_ADMIN', 'ADMIN')
  @Patch(':id')
  updateCycle(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateAppraisalCyclePayload,
  ) {
    return this.appraisalCyclesService.updateCycle(id, body);
  }

  @RequireRoles('HR_ADMIN', 'ADMIN')
  @Post(':id/launch')
  launchCycle(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: LaunchCyclePayload,
  ) {
    return this.appraisalCyclesService.launchCycle(id, body);
  }

  @RequireRoles('HR_ADMIN', 'ADMIN')
  @Patch(':id/close')
  closeCycle(@Param('id', ParseIntPipe) id: number) {
    return this.appraisalCyclesService.closeCycle(id);
  }
}
