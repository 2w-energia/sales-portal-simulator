import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

const KEY_PREFIX_LENGTH = 8;
const HASH_ALGORITHM = 'sha256';

export interface ApiKeyPayload {
  clientId: string;
  apiKeyId: string;
  scopes: string[];
}

@Injectable()
export class ApiKeysService {
  private readonly pepper: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    this.pepper = this.config.get<string>('api.keyPepper', '') || 'default-pepper-change-in-production';
  }

  /** Hash key for storage or comparison (HMAC-SHA256 with pepper). */
  hashKey(plainKey: string): string {
    return createHmac(HASH_ALGORITHM, this.pepper).update(plainKey).digest('hex');
  }

  /** Extract prefix from raw key for lookup (e.g. first 8 chars). */
  getPrefix(rawKey: string): string {
    return rawKey.slice(0, KEY_PREFIX_LENGTH);
  }

  /**
   * Validate raw API key and return client/key payload if valid.
   * Uses prefix lookup then constant-time hash comparison.
   */
  async validateKey(rawKey: string): Promise<ApiKeyPayload | null> {
    if (!rawKey || rawKey.length < KEY_PREFIX_LENGTH) return null;
    const prefix = this.getPrefix(rawKey);
    const keyHash = this.hashKey(rawKey);

    const apiKey = await this.prisma.apiKey.findFirst({
      where: { prefix, isActive: true },
      include: { client: true },
    });
    if (!apiKey || !apiKey.client.isActive) return null;
    if (apiKey.expiresAt && apiKey.expiresAt < new Date()) return null;

    const bufHash = Buffer.from(keyHash, 'hex');
    const bufStored = Buffer.from(apiKey.keyHash, 'hex');
    if (bufHash.length !== bufStored.length || !timingSafeEqual(bufHash, bufStored)) return null;

    await this.prisma.apiKey.update({
      where: { id: apiKey.id },
      data: { lastUsedAt: new Date() },
    });

    return {
      clientId: apiKey.clientId,
      apiKeyId: apiKey.id,
      scopes: apiKey.scopes,
    };
  }
}
