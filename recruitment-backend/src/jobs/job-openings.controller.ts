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
import { Public, RequireRoles } from '../auth/auth.guards';
import { JobOpeningsService } from './job-openings.service';
import { JobOpeningStatus } from '../common/recruitment.constants';

@Controller('jobs')
export class JobOpeningsController {
  constructor(private readonly jobOpeningsService: JobOpeningsService) {}

  @Public()
  @Get('public')
  findAllPublic(
    @Query('departmentId') departmentId?: string,
    @Query('workLocationId') workLocationId?: string,
    @Query('employmentType') employmentType?: string,
    @Query('workMode') workMode?: string,
    @Query('maxExperience') maxExperience?: string,
    @Query('search') search?: string,
  ) {
    return this.jobOpeningsService.listPublicJobs({
      departmentId,
      workLocationId,
      employmentType,
      workMode,
      maxExperience,
      search,
    });
  }

  @Public()
  @Get('public/:id')
  findOnePublic(@Param('id', ParseIntPipe) id: number) {
    return this.jobOpeningsService.getPublicJobById(id);
  }

  @RequireRoles('HR_ADMIN')
  @Post()
  create(@Req() req: any, @Body() body: any) {
    return this.jobOpeningsService.createJobOpening(req.user, body);
  }

  @RequireRoles('HR_ADMIN')
  @Patch(':id/status')
  updateStatus(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body()
    body: {
      status: JobOpeningStatus;
      expiresAt?: string;
      archiveReason?: string;
    },
  ) {
    return this.jobOpeningsService.updateJobStatus(req.user, id, body);
  }

  @RequireRoles('HR_ADMIN')
  @Patch(':id/form-config')
  updateFormConfig(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: Record<string, unknown>,
  ) {
    return this.jobOpeningsService.updateJobFormConfig(id, body);
  }

  @RequireRoles('HR_ADMIN', 'DEPT_MANAGER', 'ADMIN')
  @Get()
  findAllInternal(
    @Req() req: any,
    @Query('status') status?: string,
    @Query('departmentId') departmentId?: string,
    @Query('requisitionId') requisitionId?: string,
  ) {
    return this.jobOpeningsService.listInternalJobs(req.user, {
      status,
      departmentId,
      requisitionId,
    });
  }
}