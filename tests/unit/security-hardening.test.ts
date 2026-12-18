import { beforeEach, describe, expect, it } from 'vitest';
import { assertSameOrigin, enforceRateLimit, resetRateLimits } from '@/lib/security';

describe('Phase 19: Security Hardening — Rate Limiting & CSRF Origin Enforcement', () => {
  beforeEach(() => {
    resetRateLimits();
  });

  it('enforces sliding-window rate limits and recovers after window expiry', () => {
    const start = 1_700_000_000_000;
    for (let i = 0; i < 3; i += 1) {
      const res = enforceRateLimit({
        key: 'test:login:user@example.com',
        maxRequests: 3,
        windowMs: 60_000,
        now: start + i * 1000,
      });
      expect(res.remaining).toBe(2 - i);
    }

    expect(() =>
      enforceRateLimit({
        key: 'test:login:user@example.com',
        maxRequests: 3,
        windowMs: 60_000,
        now: start + 5_000,
      }),
    ).toThrow(/Too many requests/i);

    // After window slides past, request succeeds again
    const recovered = enforceRateLimit({
      key: 'test:login:user@example.com',
      maxRequests: 3,
      windowMs: 60_000,
      now: start + 65_000,
    });
    expect(recovered.remaining).toBe(2);
  });

  it('blocks cross-origin mutating requests and allows same-origin requests', () => {
    const sameOriginReq = new Request('http://localhost:3000/api/notifications', {
      method: 'PATCH',
      headers: {
        host: 'localhost:3000',
        origin: 'http://localhost:3000',
      },
    });
    expect(() => assertSameOrigin(sameOriginReq)).not.toThrow();

    const evilOriginReq = new Request('http://localhost:3000/api/notifications', {
      method: 'PATCH',
      headers: {
        host: 'localhost:3000',
        origin: 'https://evil-attacker.example',
      },
    });
    expect(() => assertSameOrigin(evilOriginReq)).toThrow(/Cross-origin/i);
  });
});
