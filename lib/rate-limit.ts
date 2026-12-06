// Rate limiting in-memory (per processo).
// Va bene con una sola istanza dell'app; con più repliche serve uno store condiviso (es. Redis).

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

const rateLimitStore = new Map<string, RateLimitEntry>();

// Pulisci le entry scadute ogni 5 minuti
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of rateLimitStore.entries()) {
    if (entry.resetTime < now) {
      rateLimitStore.delete(key);
    }
  }
}, 5 * 60 * 1000);
// Non tenere vivo il processo solo per la pulizia (test, script)
cleanupTimer.unref?.();

export interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
}

export const RATE_LIMIT_CONFIGS = {
  // Login: limita brute force (15 min window)
  login: { maxRequests: 10, windowMs: 15 * 60 * 1000 },
  // Login per account: blocca brute force distribuito su più IP
  loginAccount: { maxRequests: 20, windowMs: 15 * 60 * 1000 },
  // Forgot password: evita spam email
  forgotPassword: { maxRequests: 5, windowMs: 60 * 60 * 1000 },
  // Registrazione pubblica
  register: { maxRequests: 10, windowMs: 60 * 60 * 1000 },
  // API generiche: 100 richieste al minuto
  api: { maxRequests: 100, windowMs: 60 * 1000 },
  // Creazione rapportini: 30 al minuto
  createRapportino: { maxRequests: 30, windowMs: 60 * 1000 },
  // Ricerca: 60 richieste al minuto
  search: { maxRequests: 60, windowMs: 60 * 1000 },
} as const;

export interface RateLimitResult {
  success: boolean;
  remaining: number;
  resetTime: number;
  retryAfter?: number;
}

export function checkRateLimit(
  identifier: string,
  config: RateLimitConfig
): RateLimitResult {
  const now = Date.now();
  const key = identifier;
  
  let entry = rateLimitStore.get(key);
  
  // Se non esiste o è scaduta, crea nuova entry
  if (!entry || entry.resetTime < now) {
    entry = {
      count: 1,
      resetTime: now + config.windowMs,
    };
    rateLimitStore.set(key, entry);
    return {
      success: true,
      remaining: config.maxRequests - 1,
      resetTime: entry.resetTime,
    };
  }
  
  // Incrementa il contatore
  entry.count++;
  
  // Verifica se ha superato il limite
  if (entry.count > config.maxRequests) {
    const retryAfter = Math.ceil((entry.resetTime - now) / 1000);
    return {
      success: false,
      remaining: 0,
      resetTime: entry.resetTime,
      retryAfter,
    };
  }
  
  return {
    success: true,
    remaining: config.maxRequests - entry.count,
    resetTime: entry.resetTime,
  };
}

function getTrustedProxyCount(): number {
  const raw = Number.parseInt(process.env.TRUSTED_PROXY_COUNT ?? '', 10);
  return Number.isFinite(raw) && raw >= 0 ? raw : 1;
}

/**
 * IP del client per rate limit e audit log.
 *
 * X-Forwarded-For è una lista a cui ogni proxy aggiunge in coda l'IP da cui ha
 * ricevuto la richiesta. I valori a sinistra li decide il client, quindi NON
 * vanno usati: si conta da destra tanti hop quanti sono i proxy fidati
 * (TRUSTED_PROXY_COUNT, default 1 = Caddy).
 */
export function getClientIP(request: Request): string {
  const forwardedFor = request.headers.get('x-forwarded-for');
  if (forwardedFor) {
    const hops = forwardedFor.split(',').map((ip) => ip.trim()).filter(Boolean);
    const trusted = getTrustedProxyCount();
    if (hops.length > 0 && trusted > 0) {
      return hops[Math.max(0, hops.length - trusted)];
    }
  }

  const realIP = request.headers.get('x-real-ip')?.trim();
  if (realIP) {
    return realIP;
  }

  return 'unknown';
}

// Helper per creare una chiave di rate limit
export function createRateLimitKey(prefix: string, identifier: string): string {
  return `${prefix}:${identifier}`;
}
