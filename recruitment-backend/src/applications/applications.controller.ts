// src/applications/applications.controller.ts
import {
  Body,
  Controller,
  Param,
  ParseIntPipe,
  Post,
  Patch,
  Get,
  Req,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { RequireRoles } from '../auth/auth.guards';
import { memoryStorage } from 'multer';

import { CandidateAuthGuard, Public } from '../auth/auth.guards';
import {
  ApplicationsService,
  ApplyJobPayload,
} from './applications.service';
import { ApplicationStatus } from '../common/recruitment.constants';


@Controller('applications')
export class ApplicationsController {
  constructor(private readonly applicationsService: ApplicationsService) {}

  @Public()
  @UseGuards(CandidateAuthGuard)
  @Post('jobs/:jobId/apply')
  @UseInterceptors(
    FileInterceptor('resume', {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  applyToJob(
    @Req() req: any,
    @Param('jobId', ParseIntPipe) jobId: number,
    @Body() body: ApplyJobPayload,
    @UploadedFile() resumeFile?: Express.Multer.File,
  ) {
    return this.applicationsService.applyToJob(
      req.candidate,
      jobId,
      body,
      resumeFile,
    );
  }

  @Public()
  @UseGuards(CandidateAuthGuard)
  @Get('my')
  getMyApplications(@Req() req: any) {
    return this.applicationsService.getMyApplications(req.candidate);
  }
  @Public()
  @UseGuards(CandidateAuthGuard)
  @Get('my/:id/resume')
  downloadMyResume(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.applicationsService.downloadMyResume(req.candidate, id);
  }

  @Public()
  @UseGuards(CandidateAuthGuard)
  @Patch('my/:id/resume')
  @UseInterceptors(
    FileInterceptor('resume', {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  replaceMyResume(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() resumeFile?: Express.Multer.File,
  ) {
    return this.applicationsService.replaceMyResume(
      req.candidate,
      id,
      resumeFile,
    );
  }

  @RequireRoles('ADMIN', 'HR_ADMIN', 'DEPT_MANAGER', 'INTERVIEWER')
  @Get(':id/resume')
  downloadInternalResume(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.applicationsService.downloadInternalResume(req.user, id);
  }

  @RequireRoles('ADMIN', 'HR_ADMIN', 'DEPT_MANAGER', 'INTERVIEWER')
  @Get()
  findAllInternal(
    @Req() req: any,
    @Query('jobOpeningId') jobOpeningId?: string,
    @Query('departmentId') departmentId?: string,
    @Query('status') status?: string,
    @Query('hasRedFlags') hasRedFlags?: string,
    @Query('branch') branch?: string,
    @Query('skill') skill?: string,
    @Query('minCgpa') minCgpa?: string,
    @Query('maxBacklogs') maxBacklogs?: string,
    @Query('search') search?: string,
  ) {
    return this.applicationsService.listInternalApplications(req.user, {
      jobOpeningId,
      departmentId,
      status,
      hasRedFlags,
      branch,
      skill,
      minCgpa,
      maxBacklogs,
      search,
    });
  }

  @RequireRoles('ADMIN', 'HR_ADMIN', 'DEPT_MANAGER', 'INTERVIEWER')
  @Get(':id')
  findOneInternal(
    @Req() req: any,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.applicationsService.getInternalApplicationById(req.user, id);
  }

}