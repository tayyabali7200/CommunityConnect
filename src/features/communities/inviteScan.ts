import { isValidInviteCode, normalizeInviteCode } from '@/features/communities/schemas';

export type ScannedInviteResult = { valid: true; code: string } | { valid: false; error: string };

/**
 * Normalizes and validates a raw QR scan payload as a CommunityConnect invite code.
 */
export function parseScannedInviteCode(raw: string): ScannedInviteResult {
  const normalized = normalizeInviteCode(raw);
  if (!isValidInviteCode(normalized)) {
    return {
      valid: false,
      error: "That isn't a CommunityConnect code.",
    };
  }

  return {
    valid: true,
    code: normalized,
  };
}
