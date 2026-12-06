const TECHNICAL_ERROR_PATTERN = /\b(?:api|backend|frontend|firebase|pocketbase|paddle|stripe|webhook|http|sql|database|token|collection|record|request|response|provider|stack trace|functions?|failed to fetch|network|timeout|typeerror|referenceerror|syntaxerror)\b|https?:\/\/|[{}<>]|\b[45]\d{2}\b/i;

export function toUserFacingMessage(error: unknown, fallback: string): string {
  if (!(error instanceof Error)) return fallback;
  const message = error.message.trim();
  if (!message || TECHNICAL_ERROR_PATTERN.test(message)) return fallback;
  return message;
}
