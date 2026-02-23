import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { SimulationsController } from './simulations.controller';
import { SimulationsService } from './simulations.service';
import { EngineModule } from './engine/engine.module';
import { AuthModule } from '../auth/auth.module';
import { SIMULATION_RUN_REPOSITORY } from './repository/simulation-run.repository';
import { PrismaSimulationRunRepository } from './repository/prisma-simulation-run.repository';

@Module({
  imports: [PrismaModule, EngineModule, AuthModule],
  controllers: [SimulationsController],
  providers: [
    SimulationsService,
    {
      provide: SIMULATION_RUN_REPOSITORY,
      useClass: PrismaSimulationRunRepository,
    },
  ],
  exports: [SimulationsService],
})
export class SimulationsModule {}
