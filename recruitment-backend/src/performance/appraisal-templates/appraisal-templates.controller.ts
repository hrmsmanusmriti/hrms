import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { RequireRoles } from '../../auth/auth.guards';
import { SaveAppraisalTemplatePayload } from '../performance.types';
import { AppraisalTemplatesService } from './appraisal-templates.service';

@Controller('performance/appraisal-templates')
export class AppraisalTemplatesController {
  constructor(
    private readonly appraisalTemplatesService: AppraisalTemplatesService,
  ) {}

  @RequireRoles('HR_ADMIN', 'ADMIN', 'DEPT_MANAGER')
  @Get()
  listAppraisalTemplates() {
    return this.appraisalTemplatesService.listAppraisalTemplates();
  }

  @RequireRoles('HR_ADMIN', 'ADMIN', 'DEPT_MANAGER')
  @Get(':id')
  getAppraisalTemplate(@Param('id', ParseIntPipe) id: number) {
    return this.appraisalTemplatesService.getAppraisalTemplateById(id);
  }

  @RequireRoles('HR_ADMIN', 'ADMIN')
  @Post()
  createAppraisalTemplate(
    @Req() req: any,
    @Body() body: SaveAppraisalTemplatePayload,
  ) {
    return this.appraisalTemplatesService.createAppraisalTemplate(req.user, body);
  }

  @RequireRoles('HR_ADMIN', 'ADMIN')
  @Patch(':id')
  updateAppraisalTemplate(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @Body() body: SaveAppraisalTemplatePayload,
  ) {
    return this.appraisalTemplatesService.updateAppraisalTemplate(
      req.user,
      id,
      body,
    );
  }

  @RequireRoles('HR_ADMIN', 'ADMIN')
  @Delete(':id')
  deleteAppraisalTemplate(@Param('id', ParseIntPipe) id: number) {
    return this.appraisalTemplatesService.deleteAppraisalTemplate(id);
  }
}
