import { Module } from '@nestjs/common';
import { SimulationsController } from './simulations.controller';
import { SimulationsService } from './simulations.service';
import { EngineModule } from './engine/engine.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [EngineModule, AuthModule],
  controllers: [SimulationsController],
  providers: [SimulationsService],
  exports: [SimulationsService],
})
export class SimulationsModule {}
