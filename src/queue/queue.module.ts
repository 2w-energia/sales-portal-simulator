import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { PrismaModule } from '../prisma/prisma.module';
import { EngineModule } from '../simulations/engine/engine.module';
import { WebhooksModule } from '../webhooks/webhooks.module';
import { SIMULATIONS_QUEUE_NAME } from './queue.constants';
import { SimulationsQueueService } from './simulations-queue.service';
import { SimulationsProcessor } from './simulations.processor';

@Module({
  imports: [
    ConfigModule,
    BullModule.forRootAsync({
      useFactory: (config: ConfigService) => {
        const redis = config.get<{ url?: string; host: string; port: number; password?: string }>('redis');
        if (redis?.url) {
          return { connection: { url: redis.url } };
        }
        return {
          connection: {
            host: redis?.host ?? 'localhost',
            port: redis?.port ?? 6379,
            password: redis?.password || undefined,
          },
        };
      },
      inject: [ConfigService],
    }),
    BullModule.registerQueue({
      name: SIMULATIONS_QUEUE_NAME,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 1000 },
        removeOnComplete: { count: 1000 },
      },
    }),
    PrismaModule,
    EngineModule,
    WebhooksModule,
  ],
  providers: [SimulationsQueueService, SimulationsProcessor],
  exports: [BullModule, SimulationsQueueService],
})
export class QueueModule {}
