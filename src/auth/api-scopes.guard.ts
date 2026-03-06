import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { API_KEY_PAYLOAD_KEY } from './auth.types';
import { SCOPES_METADATA_KEY } from './scopes.decorator';

@Injectable()
export class ApiScopesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredScopes = this.reflector.getAllAndOverride<string[]>(SCOPES_METADATA_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredScopes?.length) return true;

    const request = context.switchToHttp().getRequest();
    const payload = request[API_KEY_PAYLOAD_KEY];
    const keyScopesList = (payload?.scopes as string[] | undefined) ?? [];
    // Empty scopes = full access (e.g. dev keys or legacy keys without scope assignment)
    if (keyScopesList.length === 0) return true;
    const keyScopes = new Set(keyScopesList);
    const missing = requiredScopes.filter((s) => !keyScopes.has(s));
    if (missing.length > 0) {
      throw new ForbiddenException(
        `Insufficient API key scopes (missing: ${missing.join(', ')})`,
      );
    }
    return true;
  }
}
