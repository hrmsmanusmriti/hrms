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
import { RequireRoles } from '../auth/auth.guards';
import {
  CreateAssignmentPayload,
  PerformanceService,
  SaveTemplatePayload,
  UpdateAssignmentStatusPayload,
  UpdateTaskProgressPayload,
} from './performance.service';

@Controller('performance')
export class PerformanceController {
  constructor(private readonly performanceService: PerformanceService) {}

  // Dashboard Overview

  @RequireRoles('HR_ADMIN', 'ADMIN')
  @Get('dashboard')
  getDashboard() {
    return this.performanceService.getDashboardOverview();
  }

  // Role directory (derived from the existing employees.role_code model)

  @RequireRoles('HR_ADMIN', 'ADMIN', 'DEPT_MANAGER')
  @Get('roles')
  listRoles() {
    return this.performanceService.listRoles();
  }

  // KRA Templates

  @RequireRoles('HR_ADMIN', 'ADMIN', 'DEPT_MANAGER')
  @Get('templates')
  listTemplates(
    @Query('search') search?: string,
    @Query('roleCode') roleCode?: string,
    @Query('predefined') predefined?: string,
  ) {
    return this.performanceService.listTemplates({
      search,
      roleCode,
      predefined,
    });
  }

  @RequireRoles('HR_ADMIN', 'ADMIN', 'DEPT_MANAGER')
  @Get('templates/:id')
  getTemplate(@Param('id', ParseIntPipe) id: number) {
    return this.performanceService.getTemplateById(id);
  }

  @RequireRoles('HR_ADMIN', 'ADMIN')
  @Post('templates')
  createTemplate(@Req() req: any, @Body() body: SaveTemplatePayload) {
    return this.performanceService.createTemplate(req.user, body);
  }

  @RequireRoles('HR_ADMIN', 'ADMIN')
  @Patch('templates/:id')
  updateTemplate(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: SaveTemplatePayload,
  ) {
    return this.performanceService.updateTemplate(req.user, id, body);
  }

  @RequireRoles('HR_ADMIN', 'ADMIN')
  @Delete('templates/:id')
  deleteTemplate(@Param('id', ParseIntPipe) id: number) {
    return this.performanceService.deleteTemplate(id);
  }

  // Assignable Employees Directory

  @RequireRoles('HR_ADMIN', 'ADMIN', 'DEPT_MANAGER')
  @Get('employees')
  listAssignableEmployees(
    @Req() req: any,
    @Query('roleCode') roleCode?: string,
    @Query('search') search?: string,
  ) {
    return this.performanceService.listAssignableEmployees(req.user, {
      roleCode,
      search,
    });
  }

  // KRA Assignments & Progress Tracking

  @RequireRoles('HR_ADMIN', 'ADMIN')
  @Post('assignments')
  createAssignments(@Req() req: any, @Body() body: CreateAssignmentPayload) {
    return this.performanceService.createAssignments(req.user, body);
  }

  @RequireRoles('ADMIN', 'HR_ADMIN', 'DEPT_MANAGER', 'INTERVIEWER', 'EMPLOYEE')
  @Get('assignments/my')
  getMyAssignments(@Req() req: any) {
    return this.performanceService.getMyAssignments(req.user);
  }

  @RequireRoles('ADMIN', 'HR_ADMIN', 'DEPT_MANAGER', 'INTERVIEWER', 'EMPLOYEE')
  @Get('assignments')
  listAssignments(
    @Req() req: any,
    @Query('status') status?: string,
    @Query('templateId') templateId?: string,
    @Query('employeeId') employeeId?: string,
    @Query('roleCode') roleCode?: string,
    @Query('reviewCycle') reviewCycle?: string,
    @Query('search') search?: string,
  ) {
    return this.performanceService.listAssignments(req.user, {
      status,
      templateId,
      employeeId,
      roleCode,
      reviewCycle,
      search,
    });
  }

  @RequireRoles('ADMIN', 'HR_ADMIN', 'DEPT_MANAGER', 'INTERVIEWER', 'EMPLOYEE')
  @Get('assignments/:id')
  getAssignment(@Req() req: any, @Param('id', ParseIntPipe) id: number) {
    return this.performanceService.getAssignmentById(req.user, id);
  }

  @RequireRoles('ADMIN', 'HR_ADMIN', 'DEPT_MANAGER', 'INTERVIEWER', 'EMPLOYEE')
  @Patch('assignments/:id/tasks/:taskId')
  updateTaskProgress(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Param('taskId', ParseIntPipe) taskId: number,
    @Body() body: UpdateTaskProgressPayload,
  ) {
    return this.performanceService.updateTaskProgress(
      req.user,
      id,
      taskId,
      body,
    );
  }

  @RequireRoles('ADMIN', 'HR_ADMIN', 'DEPT_MANAGER', 'INTERVIEWER', 'EMPLOYEE')
  @Patch('assignments/:id/status')
  updateAssignmentStatus(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: UpdateAssignmentStatusPayload,
  ) {
    return this.performanceService.updateAssignmentStatus(req.user, id, body);
  }

  @RequireRoles('HR_ADMIN', 'ADMIN')
  @Delete('assignments/:id')
  deleteAssignment(@Param('id', ParseIntPipe) id: number) {
    return this.performanceService.deleteAssignment(id);
  }
}
