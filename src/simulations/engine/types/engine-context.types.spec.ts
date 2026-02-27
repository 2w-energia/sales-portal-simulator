import { buildEngineContext, DEFAULT_ENGINE_CONTEXT } from './engine-context.types';

describe('buildEngineContext', () => {
  it('returns default context when configs is undefined', () => {
    const ctx = buildEngineContext(undefined);
    expect(ctx).toEqual(DEFAULT_ENGINE_CONTEXT);
  });

  it('returns default context when configs is empty', () => {
    const ctx = buildEngineContext([]);
    expect(ctx).toEqual(DEFAULT_ENGINE_CONTEXT);
  });

  it('parses known config keys into context', () => {
    const ctx = buildEngineContext([
      { configCd: 'ICMS', configValue: '0.18' },
      { configCd: 'COFINS', configValue: '0.076' },
      { configCd: 'DISCOUNT_PCT', configValue: '0.05' },
      { configCd: 'LOSS_FACTOR', configValue: '0.02' },
      { configCd: 'TUSD_P', configValue: '50.5' },
      { configCd: 'TUSD_FP', configValue: '30.25' },
    ]);
    expect(ctx.icms).toBe(0.18);
    expect(ctx.cofins).toBe(0.076);
    expect(ctx.discountPct).toBe(0.05);
    expect(ctx.lossFactor).toBe(0.02);
    expect(ctx.tusdP).toBe(50.5);
    expect(ctx.tusdFp).toBe(30.25);
  });

  it('ignores unknown config keys', () => {
    const ctx = buildEngineContext([
      { configCd: 'UNKNOWN_KEY', configValue: '999' },
      { configCd: 'ICMS', configValue: '0.12' },
    ]);
    expect(ctx.icms).toBe(0.12);
    expect((ctx as unknown as Record<string, unknown>)['UNKNOWN_KEY']).toBeUndefined();
  });

  it('uses 0 for invalid config value', () => {
    const ctx = buildEngineContext([
      { configCd: 'ICMS', configValue: 'invalid' },
      { configCd: 'incentivo', configValue: '' },
    ]);
    expect(ctx.icms).toBe(0);
    expect(ctx.incentivo).toBe(0);
  });

  it('falls back tusdEnc to tusd when encargo not set', () => {
    const ctx = buildEngineContext([
      { configCd: 'TUSD_P', configValue: '10' },
      { configCd: 'TUSD_FP', configValue: '8' },
    ]);
    expect(ctx.tusdEncP).toBe(10);
    expect(ctx.tusdEncFp).toBe(8);
  });

  it('does not override tusdEnc when explicitly set', () => {
    const ctx = buildEngineContext([
      { configCd: 'TUSD_P', configValue: '10' },
      { configCd: 'TUSD_ENC_P', configValue: '9' },
    ]);
    expect(ctx.tusdEncP).toBe(9);
  });
});
