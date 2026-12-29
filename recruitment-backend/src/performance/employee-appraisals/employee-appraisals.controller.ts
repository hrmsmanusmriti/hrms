import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Query,
  Req,
} from '@nestjs/common';
import { RequireRoles } from '../../auth/auth.guards';
import {
  AssignAppraisalReviewerPayload,
  HrApproveAppraisalPayload,
  SubmitReviewPayload,
} from '../performance.types';
import { EmployeeAppraisalsService } from './employee-appraisals.service';

@Controller('performance/appraisals')
export class EmployeeAppraisalsController {
  constructor(
    private readonly employeeAppraisalsService: EmployeeAppraisalsService,
  ) {}

  @RequireRoles('ADMIN', 'HR_ADMIN', 'DEPT_MANAGER', 'INTERVIEWER', 'EMPLOYEE')
  @Get('my')
  getMyAppraisals(@Req() req: any) {
    return this.employeeAppraisalsService.getMyAppraisals(req.user);
  }

  @RequireRoles('ADMIN', 'HR_ADMIN', 'DEPT_MANAGER', 'INTERVIEWER', 'EMPLOYEE')
  @Get()
  listAppraisals(
    @Req() req: any,
    @Query('cycleId') cycleId?: string,
    @Query('status') status?: string,
    @Query('search') search?: string,
  ) {
    return this.employeeAppraisalsService.listAppraisals(req.user, {
      cycleId,
      status,
      search,
    });
  }

  @RequireRoles('ADMIN', 'HR_ADMIN', 'DEPT_MANAGER', 'INTERVIEWER', 'EMPLOYEE')
  @Get(':id')
  getAppraisal(@Req() req: any, @Param('id', ParseIntPipe) id: number) {
    return this.employeeAppraisalsService.getAppraisalById(req.user, id);
  }

  @RequireRoles('ADMIN', 'HR_ADMIN', 'DEPT_MANAGER', 'INTERVIEWER', 'EMPLOYEE')
  @Patch(':id/self-review')
  submitSelfReview(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: SubmitReviewPayload,
  ) {
    return this.employeeAppraisalsService.submitSelfReview(req.user, id, body);
  }

  @RequireRoles('ADMIN', 'HR_ADMIN', 'DEPT_MANAGER')
  @Patch(':id/manager-review')
  submitManagerReview(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: SubmitReviewPayload,
  ) {
    return this.employeeAppraisalsService.submitManagerReview(
      req.user,
      id,
      body,
    );
  }

  @RequireRoles('HR_ADMIN', 'ADMIN')
  @Patch(':id/reviewer')
  assignReviewer(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: AssignAppraisalReviewerPayload,
  ) {
    return this.employeeAppraisalsService.assignReviewer(req.user, id, body);
  }

  @RequireRoles('HR_ADMIN', 'ADMIN')
  @Patch(':id/hr-approve')
  hrApproveAppraisal(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: HrApproveAppraisalPayload,
  ) {
    return this.employeeAppraisalsService.hrApproveAppraisal(req.user, id, body);
  }

  @RequireRoles('ADMIN', 'HR_ADMIN', 'DEPT_MANAGER', 'INTERVIEWER', 'EMPLOYEE')
  @Patch(':id/acknowledge')
  acknowledgeAppraisal(@Req() req: any, @Param('id', ParseIntPipe) id: number) {
    return this.employeeAppraisalsService.acknowledgeAppraisal(req.user, id);
  }
}
