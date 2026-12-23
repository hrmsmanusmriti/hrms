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
import { SaveTemplatePayload } from '../performance.types';
import { KraTemplatesService } from './kra-templates.service';

@Controller('performance/templates')
export class KraTemplatesController {
  constructor(private readonly kraTemplatesService: KraTemplatesService) {}

  @RequireRoles('HR_ADMIN', 'ADMIN', 'DEPT_MANAGER')
  @Get('departments')
  listDepartments() {
    return this.kraTemplatesService.listDepartments();
  }

  @RequireRoles('HR_ADMIN', 'ADMIN', 'DEPT_MANAGER')
  @Get('roles')
  listRoles() {
    return this.kraTemplatesService.listRoles();
  }

  @RequireRoles('HR_ADMIN', 'ADMIN', 'DEPT_MANAGER')
  @Get()
  listTemplates(
    @Query('search') search?: string,
    @Query('role') role?: string,
    @Query('designationId') designationId?: string,
    @Query('department') department?: string,
    @Query('predefined') predefined?: string,
    @Query('status') status?: string,
  ) {
    return this.kraTemplatesService.listTemplates({
      search,
      role,
      designationId,
      department,
      predefined,
      status,
    });
  }

  @RequireRoles('HR_ADMIN', 'ADMIN', 'DEPT_MANAGER')
  @Get(':id')
  getTemplate(@Param('id', ParseIntPipe) id: number) {
    return this.kraTemplatesService.getTemplateById(id);
  }

  @RequireRoles('HR_ADMIN', 'ADMIN')
  @Post()
  createTemplate(@Req() req: any, @Body() body: SaveTemplatePayload) {
    return this.kraTemplatesService.createTemplate(req.user, body);
  }

  @RequireRoles('HR_ADMIN', 'ADMIN')
  @Patch(':id')
  updateTemplate(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: SaveTemplatePayload,
  ) {
    return this.kraTemplatesService.updateTemplate(req.user, id, body);
  }

  @RequireRoles('HR_ADMIN', 'ADMIN')
  @Delete(':id')
  deleteTemplate(@Param('id', ParseIntPipe) id: number) {
    return this.kraTemplatesService.deleteTemplate(id);
  }
}
