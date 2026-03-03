import { BadRequestException } from '@nestjs/common';
import type { CreateSimulationDto, HorizonMonths } from '../dto/create-simulation.dto';

const VALID_HORIZON: HorizonMonths[] = [36, 60, 84];

/**
 * Validates horizonMonths and that each consumer unit's cp/cfp arrays
 * have length equal to horizonMonths. Throws BadRequestException on failure.
 */
export function validateHorizonAndArrays(dto: CreateSimulationDto): void {
  if (!VALID_HORIZON.includes(dto.horizonMonths)) {
    throw new BadRequestException(`horizonMonths must be one of ${VALID_HORIZON.join(', ')}`);
  }
  const expectedLen = dto.horizonMonths;
  for (const uc of dto.consumerUnits) {
    if (uc.cp.length !== expectedLen || uc.cfp.length !== expectedLen) {
      throw new BadRequestException(
        `Consumer unit ${uc.ucId}: cp and cfp must have length ${expectedLen}`,
      );
    }
  }
}
