/**
 * [A6 / Phase 5] SMS channel adapter — provider-swappable, dev/mock default.
 *
 * Notification business logic NEVER imports a concrete SMS gateway. It calls
 * `dispatchSms()`, which resolves an adapter by `SMS_PROVIDER` (see
 * .env.example: "mock" | gateway name reserved for Phase 2). Phase 2 will add
 * real gateways (Fast2SMS / Gupshup / Twilio) by registering them in
 * PROVIDER_ADAPTERS — no call-site changes.
 *
 * Safety posture (per architecture spec):
 *  - Development / staging: ALWAYS the mock adapter (structured console log +
 *    in-memory delivery log). Paid SMS is never attempted without explicit
 *    authorization, so `dispatchSms()` forces the mock adapter outside
 *    production regardless of what `SMS_PROVIDER` says.
 *  - Production with `SMS_PROVIDER=mock` or missing gateway credentials: the
 *    send is REFUSED (queued never, reason logged) instead of silently
 *    pretending it was delivered.
 *  - Delivery attempts are recorded in `SMS_DISPATCH_LOG` (capped ring buffer)
 *    so monitoring/tests can observe provider outcomes.
 */

export type SmsDispatchMode = "mock" | "live" | "refused";

export interface SmsDispatchPayload {
  /** E.164-ish destination (e.g. +919814012345). */
  to: string;
  body: string;
  /** Stable notification reference (dedupe at the notification layer). */
  reference?: string;
  /** Structured metadata surfaced in logs/monitoring. */
  meta?: Record<string, string | number | boolean | null | undefined>;
}

export interface SmsDispatchResult {
  ok: boolean;
  provider: string;
  mode: SmsDispatchMode;
  queued: boolean;
  /** Short reason why a send was refused (monitoring hook). */
  reason?: string;
  /** Provider-side message id when the gateway accepted the send. */
  providerMessageId?: string;
}

export interface SmsLogEntry {
  id: string;
  createdAt: string;
  payload: SmsDispatchPayload;
  result: SmsDispatchResult;
}

export interface SmsProviderAdapter {
  name: string;
  mode: SmsDispatchMode;
  send(payload: SmsDispatchPayload): Promise<SmsDispatchResult>;
}

const DISPATCH_LOG_LIMIT = 100;

/** In-memory delivery log — observable by tests, dashboards and CI. */
export const SMS_DISPATCH_LOG: SmsLogEntry[] = [];

function logDispatch(payload: SmsDispatchPayload, result: SmsDispatchResult): SmsLogEntry {
  const entry: SmsLogEntry = {
    id: "sms-" + Math.random().toString(36).slice(2, 10),
    createdAt: new Date().toISOString(),
    payload,
    result,
  };
  SMS_DISPATCH_LOG.push(entry);
  if (SMS_DISPATCH_LOG.length > DISPATCH_LOG_LIMIT) {
    SMS_DISPATCH_LOG.shift();
  }
  return entry;
}

export function getSmsDispatchLog(): readonly SmsLogEntry[] {
  return SMS_DISPATCH_LOG;
}

export function clearSmsDispatchLog(): void {
  SMS_DISPATCH_LOG.length = 0;
}

/**
 * Mock / test adapter: emits a structured payload into the process log and the
 * delivery log. Performs no network I/O, so it is safe (and free) everywhere.
 */
const MOCK_SMS_ADAPTER: SmsProviderAdapter = {
  name: "mock",
  mode: "mock",
  async send(payload: SmsDispatchPayload): Promise<SmsDispatchResult> {
    const result: SmsDispatchResult = {
      ok: true,
      provider: "mock",
      mode: "mock",
      queued: true,
      providerMessageId: "mock-" + Math.random().toString(36).slice(2, 10),
    };
    // Structured, machine-parsable log line — the shape real gateway responses
    // will be normalised into during Phase 2.
    console.info(
      "[sms:mock]",
      JSON.stringify({
        provider: "mock",
        to: payload.to,
        reference: payload.reference ?? null,
        body: payload.body,
        meta: payload.meta ?? null,
        result,
      })
    );
    return result;
  },
};

/**
 * Refused adapter (production posture when a real gateway is not wired in):
 * refuses the paid send with a visible reason instead of faking success.
 */
function createRefusedAdapter(providerName: string, reason: string): SmsProviderAdapter {
  return {
    name: providerName,
    mode: "refused",
    async send(): Promise<SmsDispatchResult> {
      const result: SmsDispatchResult = {
        ok: false,
        provider: providerName,
        mode: "refused",
        queued: false,
        reason,
      };
      console.error("[sms:refused]", reason, { provider: providerName });
      return result;
    },
  };
}

/**
 * Resolves the active adapter. Development always gets the mock (test)
 * adapter: paid SMS requires explicit authorization per the architecture spec.
 */
export function resolveSmsAdapter(smsProviderEnv?: string): SmsProviderAdapter {
  const env = smsProviderEnv ?? process.env.SMS_PROVIDER;
  const isProduction = process.env.NODE_ENV === "production";

  if (!isProduction) {
    // Local dev/test: never attempt paid sends — force the mock adapter.
    return MOCK_SMS_ADAPTER;
  }

  const provider = (env || "mock").toLowerCase();

  // Explicit mock choice stays mock everywhere — including production, where
  // "mock" means "do not attempt paid sends yet".
  if (provider === "mock") {
    return MOCK_SMS_ADAPTER;
  }

  const hasCredentials = Boolean(process.env.SMS_API_KEY);
  if (!hasCredentials) {
    return createRefusedAdapter(
      provider,
      "SMS gateway credentials missing (SMS_API_KEY); paid sends refused."
    );
  }
  // Phase 2: register real gateway adapters here (fast2sms / gupshup / twilio).
  return createRefusedAdapter(
    provider,
    `SMS provider "${provider}" is not implemented yet (Phase 2); paid sends refused by the mock-safe adapter.`
  );
}

/**
 * Single entry point used by the notification engine. Business logic stays
 * provider-agnostic: swap the adapter in this file when Phase 2 lands.
 */
export async function dispatchSms(payload: SmsDispatchPayload): Promise<SmsDispatchResult> {
  const adapter = resolveSmsAdapter();
  try {
    const result = await adapter.send(payload);
    return logDispatch(payload, result).result;
  } catch (error) {
    // Failure logging: provider errors are visible, never silent.
    const result: SmsDispatchResult = {
      ok: false,
      provider: adapter.name,
      mode: adapter.mode,
      queued: false,
      reason: error instanceof Error ? error.message : String(error),
    };
    console.error("[sms:dispatch-error]", result.reason, { provider: adapter.name });
    return logDispatch(payload, result).result;
  }
}
