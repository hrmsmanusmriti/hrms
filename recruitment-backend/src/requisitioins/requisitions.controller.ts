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
import { RequireRoles } from '../auth/auth.guards';
import { RequisitionsService } from './requisitions.service'

@Controller('requisitions')
export class RequisitionsController {
  constructor(private readonly requisitionsService: RequisitionsService) {}

  @RequireRoles('DEPT_MANAGER', 'HR_ADMIN', 'ADMIN')
  @Get('lookups')
  getLookups() {
    return this.requisitionsService.getLookups();
  }

  @RequireRoles('DEPT_MANAGER', 'HR_ADMIN', 'ADMIN')
  @Post()
  create(
    @Req() req: any,
    @Body()
    body: {
      departmentId?: number;
      designationId: number;
      workLocationId: number;
      headcountRequested: number;
      experienceLevel?: 'INTERN' | 'ENTRY' | 'MID' | 'SENIOR';
      requisitionType?:
        | 'NEW_POSITION'
        | 'REPLACEMENT'
        | 'FRESHER_INTAKE'
        | 'INTERN_TO_FTE';
      employmentType?:
        | 'FULL_TIME'
        | 'INTERNSHIP'
        | 'CONTRACT'
        | 'INTERN_TO_FTE';
      workMode?: 'ON_SITE' | 'REMOTE' | 'HYBRID';
      priority?: 'HIGH' | 'MEDIUM' | 'LOW' | 'CRITICAL';
      minExperienceYears?: number;
      maxExperienceYears?: number | null;
      budgetMinCtc: number;
      budgetMaxCtc: number;
      targetJoiningDate: string;
      justification: string;
    },
  ) {
    return this.requisitionsService.createRequisition(req.user, body);
  }

  @RequireRoles('DEPT_MANAGER', 'HR_ADMIN', 'ADMIN')
  @Get()
  findAll(
    @Req() req: any,
    @Query('status') status?: string,
    @Query('departmentId') departmentId?: string,
    @Query('priority') priority?: string,
  ) {
    return this.requisitionsService.listRequisitions(req.user, {
      status,
      departmentId,
      priority,
    });
  }

  // Stage 1: HR reviews headcount, details, and salary band
  @RequireRoles('HR_ADMIN')
  @Patch(':id/hr-review')
  hrReview(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body()
    body: {
      decision: 'FORWARD_TO_ADMIN' | 'DECLINED';
      hrReviewNotes?: string;
      decisionReason?: string;
      budgetMinCtc?: number;
      budgetMaxCtc?: number;
    },
  ) {
    return this.requisitionsService.hrReviewRequisition(req.user, id, body);
  }

  // Stage 2: Admin gives final budget & headcount sign-off
  @RequireRoles('ADMIN')
  @Patch(':id/admin-decision')
  adminDecision(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body()
    body: {
      decision: 'APPROVED' | 'DECLINED';
      decisionReason?: string;
    },
  ) {
    return this.requisitionsService.adminDecision(req.user, id, body);
  }
}