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
import {
  CreateAssignmentPayload,
  UpdateAssignmentPayload,
  UpdateAssignmentStatusPayload,
  UpdateAssignmentTargetsPayload,
  UpdateTaskProgressPayload,
} from '../performance.types';
import { KraAssignmentsService } from './kra-assignments.service';

@Controller('performance/assignments')
export class KraAssignmentsController {
  constructor(private readonly kraAssignmentsService: KraAssignmentsService) {}

  @RequireRoles('HR_ADMIN', 'ADMIN')
  @Post()
  createAssignments(@Req() req: any, @Body() body: CreateAssignmentPayload) {
    return this.kraAssignmentsService.createAssignments(req.user, body);
  }

  @RequireRoles('ADMIN', 'HR_ADMIN', 'DEPT_MANAGER', 'INTERVIEWER', 'EMPLOYEE')
  @Get('my')
  getMyAssignments(@Req() req: any) {
    return this.kraAssignmentsService.getMyAssignments(req.user);
  }

  @RequireRoles('ADMIN', 'HR_ADMIN', 'DEPT_MANAGER', 'INTERVIEWER', 'EMPLOYEE')
  @Get()
  listAssignments(
    @Req() req: any,
    @Query('status') status?: string,
    @Query('templateId') templateId?: string,
    @Query('employeeId') employeeId?: string,
    @Query('departmentId') departmentId?: string,
    @Query('reviewCycle') reviewCycle?: string,
    @Query('search') search?: string,
  ) {
    return this.kraAssignmentsService.listAssignments(req.user, {
      status,
      templateId,
      employeeId,
      departmentId,
      reviewCycle,
      search,
    });
  }

  @RequireRoles('ADMIN', 'HR_ADMIN', 'DEPT_MANAGER', 'INTERVIEWER', 'EMPLOYEE')
  @Get(':id')
  getAssignment(@Req() req: any, @Param('id', ParseIntPipe) id: number) {
    return this.kraAssignmentsService.getAssignmentById(req.user, id);
  }

  @RequireRoles('ADMIN', 'HR_ADMIN', 'DEPT_MANAGER', 'INTERVIEWER', 'EMPLOYEE')
  @Patch(':id/tasks/:taskId')
  updateTaskProgress(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Param('taskId', ParseIntPipe) taskId: number,
    @Body() body: UpdateTaskProgressPayload,
  ) {
    return this.kraAssignmentsService.updateTaskProgress(
      req.user,
      id,
      taskId,
      body,
    );
  }

  @RequireRoles('HR_ADMIN', 'ADMIN')
  @Patch(':id')
  updateAssignment(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateAssignmentPayload,
  ) {
    return this.kraAssignmentsService.updateAssignment(req.user, id, body);
  }

  @RequireRoles('HR_ADMIN', 'ADMIN')
  @Patch(':id/targets')
  updateAssignmentTargets(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateAssignmentTargetsPayload,
  ) {
    return this.kraAssignmentsService.updateAssignmentTargets(req.user, id, body);
  }

  @RequireRoles('ADMIN', 'HR_ADMIN', 'DEPT_MANAGER', 'INTERVIEWER', 'EMPLOYEE')
  @Patch(':id/status')
  updateAssignmentStatus(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateAssignmentStatusPayload,
  ) {
    return this.kraAssignmentsService.updateAssignmentStatus(req.user, id, body);
  }

  @RequireRoles('HR_ADMIN', 'ADMIN')
  @Delete(':id')
  deleteAssignment(@Param('id', ParseIntPipe) id: number) {
    return this.kraAssignmentsService.deleteAssignment(id);
  }
}
