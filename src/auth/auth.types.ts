import { ApiKeyPayload } from './api-keys.service';

export const API_KEY_PAYLOAD_KEY = 'apiKeyPayload';

/** Request shape after ApiKeyGuard: auth payload and relevant headers. */
export interface RequestWithAuth {
  [API_KEY_PAYLOAD_KEY]: ApiKeyPayload;
  headers?: {
    'idempotency-key'?: string;
  };
}
