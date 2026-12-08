import { ExceptionFilter, Catch, ArgumentsHost, HttpException, HttpStatus } from '@nestjs/common';
import { Request, Response } from 'express';
import { captureException } from '../sentry/sentry';

/**
 * Catches every exception, shapes it into the standard `{ code, message, data }`
 * envelope, logs server-side failures via the per-request pino logger, and
 * forwards them to Sentry (tagged with the request correlation id).
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    if (host.getType() !== 'http') return;

    const ctx = host.switchToHttp();
    const req = ctx.getRequest<Request & { id?: string; log?: any }>();
    const res = ctx.getResponse<Response>();

    const isHttp = exception instanceof HttpException;
    const status = isHttp ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;

    let message: string;
    if (isHttp) {
      const body = exception.getResponse();
      const raw = typeof body === 'string' ? body : (body as any).message || exception.message;
      message = Array.isArray(raw) ? raw[0] : raw;
    } else {
      message = 'Internal server error';
    }

    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      req.log?.error({ err: exception, req_id: req.id }, message);
      captureException(exception, req.id);
    }

    res.status(status).json({ code: status, message, data: null });
  }
}
