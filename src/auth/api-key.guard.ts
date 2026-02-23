import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiKeysService } from './api-keys.service';
import { API_KEY_PAYLOAD_KEY } from './auth.types';

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(
    private readonly apiKeysService: ApiKeysService,
    private readonly config: ConfigService,
  ) {}

  private getHeaderKey(context: ExecutionContext): string | undefined {
    const headerName = this.config.get<string>('api.keyHeader', 'X-API-Key');
    const request = context.switchToHttp().getRequest();
    return request.headers[headerName.toLowerCase()] ?? request.headers['x-api-key'];
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const rawKey = this.getHeaderKey(context);
    if (!rawKey) {
      throw new UnauthorizedException('Missing X-API-Key header');
    }
    const payload = await this.apiKeysService.validateKey(rawKey);
    if (!payload) {
      throw new UnauthorizedException('Invalid or expired API key');
    }
    const request = context.switchToHttp().getRequest();
    request[API_KEY_PAYLOAD_KEY] = payload;
    return true;
  }
}

export { API_KEY_PAYLOAD_KEY };
