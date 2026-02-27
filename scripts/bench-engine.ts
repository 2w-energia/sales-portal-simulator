import { performance } from 'node:perf_hooks';
import { EngineService } from '../src/simulations/engine/engine.service';

type Scenario = {
  name: string;
  ucs: number;
  horizonMonths: number;
  includeMatrix: boolean;
};

function percentile(sorted: number[], p: number): number {
  const idx = Math.max(0, Math.min(sorted.length - 1, Math.floor(p * (sorted.length - 1))));
  return sorted[idx];
}

function buildInput(ucs: number, N: number, includeMatrix: boolean) {
  const consumerUnits = Array.from({ length: ucs }, (_, i) => ({
    ucId: `uc-${i + 1}`,
    state: 'SP',
    categoryCd: 'RES',
    cp: Array.from({ length: N }, (_, m) => 100 + (m % 12)),
    cfp: Array.from({ length: N }, (_, m) => 200 + (m % 12)),
    dp: 10,
    dfp: 8,
  }));

  return {
    horizonMonths: N,
    productId: 'prod-001',
    optionCd: 'OPT-A',
    includeMatrix,
    simulationConfigs: [
      { configCd: 'DISCOUNT_PCT', configValue: '0.08' },
      { configCd: 'LOSS_FACTOR', configValue: '0.05' },
      { configCd: 'ICMS', configValue: '0.18' },
      { configCd: 'COFINS', configValue: '0.076' },
      { configCd: 'incentivo', configValue: '0.1' },
      { configCd: 'TUSD_P', configValue: '50' },
      { configCd: 'TUSD_FP', configValue: '40' },
      { configCd: 'TUSD_ENC_P', configValue: '50' },
      { configCd: 'TUSD_ENC_FP', configValue: '40' },
      { configCd: 'TE_P', configValue: '0.5' },
      { configCd: 'TE_FP', configValue: '0.4' },
      { configCd: 'ENCARGOS_P', configValue: '0.1' },
      { configCd: 'ENCARGOS_FP', configValue: '0.08' },
      { configCd: 'GEN_COST', configValue: '100' },
      { configCd: 'OUTROS_M', configValue: '10' },
    ],
    consumerUnits,
  };
}

async function run() {
  const service = new EngineService();
  const scenarios: Scenario[] = [
    { name: '1 UC, N=84, includeMatrix=false', ucs: 1, horizonMonths: 84, includeMatrix: false },
    { name: '20 UCs, N=84, includeMatrix=false', ucs: 20, horizonMonths: 84, includeMatrix: false },
    { name: '20 UCs, N=84, includeMatrix=true', ucs: 20, horizonMonths: 84, includeMatrix: true },
  ];

  const runs = 10;

  for (const s of scenarios) {
    // Warm-up
    service.run(buildInput(s.ucs, s.horizonMonths, s.includeMatrix));

    const times: number[] = [];
    for (let i = 0; i < runs; i++) {
      const input = buildInput(s.ucs, s.horizonMonths, s.includeMatrix);
      const t0 = performance.now();
      service.run(input);
      const t1 = performance.now();
      times.push(t1 - t0);
    }

    const sorted = [...times].sort((a, b) => a - b);
    const avg = times.reduce((a, b) => a + b, 0) / times.length;
    const p95 = percentile(sorted, 0.95);

    // eslint-disable-next-line no-console
    console.log(`\n[bench] ${s.name}`);
    // eslint-disable-next-line no-console
    console.log(`runs=${runs} avg_ms=${avg.toFixed(2)} p95_ms=${p95.toFixed(2)} min_ms=${sorted[0].toFixed(2)} max_ms=${sorted[sorted.length - 1].toFixed(2)}`);
  }
}

run().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exitCode = 1;
});
