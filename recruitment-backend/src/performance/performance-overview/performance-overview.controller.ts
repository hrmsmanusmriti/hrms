import { Controller, Get, Query, Req } from '@nestjs/common';
import { RequireRoles } from '../../auth/auth.guards';
import { PerformanceOverviewService } from './performance-overview.service';

@Controller('performance')
export class PerformanceOverviewController {
  constructor(
    private readonly overviewService: PerformanceOverviewService,
  ) {}

  @RequireRoles('HR_ADMIN', 'ADMIN', 'DEPT_MANAGER')
  @Get('rating-scales')
  listRatingScales() {
    return this.overviewService.listRatingScales();
  }

  @RequireRoles('HR_ADMIN', 'ADMIN', 'DEPT_MANAGER')
  @Get('departments-and-designations')
  listDepartmentsAndDesignations() {
    return this.overviewService.listDepartmentsAndDesignations();
  }

  @RequireRoles('HR_ADMIN', 'ADMIN')
  @Get('dashboard')
  getDashboard() {
    return this.overviewService.getDashboardOverview();
  }

  @RequireRoles('HR_ADMIN', 'ADMIN', 'DEPT_MANAGER')
  @Get('employees')
  listAssignableEmployees(
    @Req() req: any,
    @Query('departmentId') departmentId?: string,
    @Query('roleCode') roleCode?: string,
    @Query('search') search?: string,
  ) {
    return this.overviewService.listAssignableEmployees(req.user, {
      departmentId,
      roleCode,
      search,
    });
  }
}
