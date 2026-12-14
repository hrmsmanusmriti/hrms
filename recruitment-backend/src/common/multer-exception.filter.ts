import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response, Request } from 'express';
import { MulterError } from 'multer';

@Catch(MulterError)
export class MulterExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(MulterExceptionFilter.name);

  catch(exception: MulterError, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();
    const req = ctx.getRequest<Request>();

    if (exception.code === 'LIMIT_FILE_SIZE') {
      this.logger.warn(
        `[UPLOAD_REJECTED_SIZE_LIMIT] path="${req.url}" ip="${req.ip}" message="File exceeded 5 MB Multer stream limit"`,
      );
      return res.status(HttpStatus.PAYLOAD_TOO_LARGE).json({
        statusCode: HttpStatus.PAYLOAD_TOO_LARGE,
        error: 'Payload Too Large',
        message: 'Uploaded file exceeds the maximum allowed size of 5 MB.',
      });
    }

    if (exception.code === 'LIMIT_UNEXPECTED_FILE') {
      this.logger.warn(
        `[UPLOAD_REJECTED_FIELD] path="${req.url}" field="${exception.field}" message="Unexpected form field name"`,
      );
      return res.status(HttpStatus.BAD_REQUEST).json({
        statusCode: HttpStatus.BAD_REQUEST,
        error: 'Bad Request',
        message: `Unexpected upload field "${exception.field}". Use form field name "resume".`,
      });
    }

    this.logger.warn(
      `[UPLOAD_REJECTED_MULTER] code="${exception.code}" message="${exception.message}"`,
    );
    return res.status(HttpStatus.BAD_REQUEST).json({
      statusCode: HttpStatus.BAD_REQUEST,
      error: 'Bad Request',
      message: exception.message,
    });
  }
}