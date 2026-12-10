import "server-only";

export type LogLevel = "debug" | "info" | "warn" | "error";

export type LogFields = Record<
  string,
  string | number | boolean | null | undefined
>;

const LEVEL_WEIGHT: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

function currentMinLevel(): LogLevel {
  if (process.env.ZAYORA_DEBUG === "1") return "debug";
  const raw = process.env.LOG_LEVEL?.trim().toLowerCase();
  if (raw === "debug" || raw === "info" || raw === "warn" || raw === "error") {
    return raw;
  }
  return "info";
}

function emit(level: LogLevel, event: string, fields: LogFields = {}) {
  if (LEVEL_WEIGHT[level] < LEVEL_WEIGHT[currentMinLevel()]) return;

  const cleanFields: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) {
      cleanFields[key] = value;
    }
  }

  const payload = JSON.stringify({
    timestamp: new Date().toISOString(),
    level,
    event,
    ...cleanFields,
  });

  if (level === "error") {
    console.error(payload);
  } else if (level === "warn") {
    console.warn(payload);
  } else {
    console.info(payload);
  }
}

/**
 * Logger estruturado em JSON para rastrear operações críticas (como depósito e
 * entrega automática do Cofre Zayora) sem vazar links, tokens ou dados pessoais.
 */
export const logger = {
  debug: (event: string, fields?: LogFields) => emit("debug", event, fields),
  info: (event: string, fields?: LogFields) => emit("info", event, fields),
  warn: (event: string, fields?: LogFields) => emit("warn", event, fields),
  error: (event: string, fields?: LogFields) => emit("error", event, fields),
};
