import { Module } from '@nestjs/common';
import { ApiKeysService } from './api-keys.service';
import { ApiKeyGuard } from './api-key.guard';
import { ApiScopesGuard } from './api-scopes.guard';

@Module({
  providers: [ApiKeysService, ApiKeyGuard, ApiScopesGuard],
  exports: [ApiKeysService, ApiKeyGuard, ApiScopesGuard],
})
export class AuthModule {}
