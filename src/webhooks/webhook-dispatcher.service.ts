import { Injectable } from '@nestjs/common';
import { createHmac } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { WebhooksService } from './webhooks.service';

const SIGNATURE_HEADER = 'x-webhook-signature';
const SIGNATURE_PREFIX = 'sha256=';
const REQUEST_TIMEOUT_MS = 10_000;
const MAX_ATTEMPTS = 3;
const BACKOFF_DELAYS_MS = [1000, 2000, 4000];

export interface DispatchPayload {
  /** Set by dispatcher from eventName; callers may omit */
  event?: string;
  simulationId?: string;
  [key: string]: unknown;
}

@Injectable()
export class WebhookDispatcherService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly webhooksService: WebhooksService,
  ) {}

  /**
   * Dispatches a webhook event to all active subscriptions for the client that listen to this event.
   * Records each delivery attempt and retries with backoff on failure.
   */
  async dispatch(clientId: string, eventName: string, payload: DispatchPayload): Promise<void> {
    const subscriptions = await this.webhooksService.findActiveByClientAndEvent(clientId, eventName);
    if (subscriptions.length === 0) return;

    const body = JSON.stringify({ ...payload, event: eventName });
    const simulationId = payload.simulationId ?? null;

    for (const sub of subscriptions) {
      await this.dispatchToOne(sub.id, sub.targetUrl, sub.secret, eventName, body, simulationId);
    }
  }

  private async dispatchToOne(
    webhookId: string,
    targetUrl: string,
    secret: string,
    eventName: string,
    body: string,
    simulationId: string | null,
  ): Promise<void> {
    const signature = this.signPayload(secret, body);
    let lastError: string | null = null;
    let attempt = 0;

    while (attempt < MAX_ATTEMPTS) {
      attempt++;
      const attemptRecord = await this.prisma.webhookDeliveryAttempt.create({
        data: {
          webhookId,
          simulationId,
          eventName,
          payload: JSON.parse(body) as object,
          attemptNumber: attempt,
          status: 'pending',
        },
      });

      try {
        const res = await this.sendRequest(targetUrl, body, signature, eventName);
        const responseStatus = res.status;
        const responseBody = await res.text();

        await this.prisma.webhookDeliveryAttempt.update({
          where: { id: attemptRecord.id },
          data: {
            responseStatus,
            responseBody: responseBody.slice(0, 10_000),
            deliveredAt: new Date(),
            status: responseStatus >= 200 && responseStatus < 300 ? 'delivered' : 'failed',
            ...(responseStatus >= 200 && responseStatus < 300 ? {} : { failedAt: new Date() }),
            nextRetryAt:
              attempt < MAX_ATTEMPTS && !(responseStatus >= 200 && responseStatus < 300)
                ? new Date(Date.now() + BACKOFF_DELAYS_MS[attempt - 1])
                : null,
          },
        });

        if (responseStatus >= 200 && responseStatus < 300) {
          return;
        }
        lastError = `HTTP ${responseStatus}`;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        lastError = message;
        await this.prisma.webhookDeliveryAttempt.update({
          where: { id: attemptRecord.id },
          data: {
            responseBody: message.slice(0, 2000),
            failedAt: new Date(),
            status: 'failed',
            nextRetryAt:
              attempt < MAX_ATTEMPTS
                ? new Date(Date.now() + BACKOFF_DELAYS_MS[attempt - 1])
                : null,
          },
        });
      }

      if (attempt < MAX_ATTEMPTS) {
        await this.sleep(BACKOFF_DELAYS_MS[attempt - 1]);
      }
    }
  }

  private signPayload(secret: string, body: string): string {
    const hmac = createHmac('sha256', secret);
    hmac.update(body);
    return SIGNATURE_PREFIX + hmac.digest('hex');
  }

  private async sendRequest(
    url: string,
    body: string,
    signature: string,
    eventName: string,
  ): Promise<Response> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          [SIGNATURE_HEADER]: signature,
          'X-Webhook-Event': eventName,
          'User-Agent': '2w-simulator-webhook/1.0',
        },
        body,
        signal: controller.signal,
      });
      return res;
    } finally {
      clearTimeout(timeout);
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
