import { Module } from '@nestjs/common';
import { EngineService } from './engine.service';
import { SIMULATION_ENGINE } from './simulation-engine.port';

@Module({
  providers: [
    EngineService,
    { provide: SIMULATION_ENGINE, useExisting: EngineService },
  ],
  exports: [EngineService, SIMULATION_ENGINE],
})
export class EngineModule {}
