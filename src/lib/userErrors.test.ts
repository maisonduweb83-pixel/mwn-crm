import { describe, expect, it } from 'vitest';
import { toUserFacingMessage } from './userErrors';

describe('toUserFacingMessage', () => {
  it('keeps clear business messages', () => {
    expect(toUserFacingMessage(new Error('Invitation introuvable.'), 'Réessayez.')).toBe('Invitation introuvable.');
  });

  it('replaces implementation details with the operation-specific fallback', () => {
    expect(toUserFacingMessage(new Error('PocketBase HTTP 403: {"message":"denied"}'), 'Impossible de terminer cette action.')).toBe('Impossible de terminer cette action.');
    expect(toUserFacingMessage('indisponible', 'Réessayez.')).toBe('Réessayez.');
  });
});
