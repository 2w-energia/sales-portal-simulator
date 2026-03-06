import { SetMetadata } from '@nestjs/common';

export const SCOPES_METADATA_KEY = 'scopes';

/**
 * Declares which API key scopes are required for the route.
 * Use with ApiScopesGuard. Example: @Scopes('simulations:write')
 */
export const Scopes = (...scopes: string[]) => SetMetadata(SCOPES_METADATA_KEY, scopes);
