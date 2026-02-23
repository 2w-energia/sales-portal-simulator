import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Request } from 'express';
import type { RequestWithId } from './request-id.middleware';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const req = http.getRequest<Request & RequestWithId>();
    const requestId = req.requestId ?? 'unknown';
    const method = req.method;
    const url = req.url;
    const start = Date.now();

    return next.handle().pipe(
      tap({
        next: () => {
          const statusCode = context.switchToHttp().getResponse().statusCode;
          const durationMs = Date.now() - start;
          console.log(
            JSON.stringify({
              requestId,
              method,
              url,
              statusCode,
              durationMs,
              level: 'info',
            }),
          );
        },
        error: (err) => {
          const statusCode =
            typeof err.getStatus === 'function' ? err.getStatus() : err.status ?? 500;
          const durationMs = Date.now() - start;
          console.log(
            JSON.stringify({
              requestId,
              method,
              url,
              statusCode,
              durationMs,
              level: 'error',
              error: err.message,
            }),
          );
        },
      }),
    );
  }
}
