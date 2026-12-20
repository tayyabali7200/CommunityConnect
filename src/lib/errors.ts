import { logger } from '@/lib/logger';

export class AppError extends Error {
  readonly code: string;
  readonly userMessage: string;

  constructor(code: string, userMessage: string) {
    super(userMessage);
    this.name = 'AppError';
    this.code = code;
    this.userMessage = userMessage;
  }
}

interface ErrorLike {
  code?: unknown;
  message?: unknown;
  status?: unknown;
  name?: unknown;
}

function asString(value: unknown): string {
  return typeof value === 'string' ? value.toLowerCase() : '';
}

/**
 * Maps Supabase auth, PostgREST, and network errors into safe, user-facing AppError instances
 * without exposing raw server text that may contain emails or tokens.
 */
export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }

  const errObj: ErrorLike = typeof error === 'object' && error !== null ? (error as ErrorLike) : {};

  const code = asString(errObj.code);
  const message = asString(errObj.message);
  const name = asString(errObj.name);
  const status = typeof errObj.status === 'number' ? errObj.status : undefined;

  if (process.env.NODE_ENV !== 'test') {
    const reason =
      message.includes('sending') && message.includes('email')
        ? 'email_send_failed'
        : message.includes('database error')
          ? 'database_error'
          : 'other';
    logger.warn('Auth/API error mapped', { name, code, status, reason });
  }

  if (
    message.includes('too many attempts. please try again later') ||
    message.includes('too many attempts')
  ) {
    return new AppError('RATE_LIMITED', 'Too many attempts. Please try again later.');
  }

  if (message.includes('posting limit reached')) {
    return new AppError('POST_RATE_LIMITED', 'Posting limit reached. Please try again later.');
  }

  if (
    message.includes('authentication required') ||
    message.includes('jwt expired') ||
    message.includes('invalid jwt') ||
    code === 'pgrst301'
  ) {
    return new AppError('AUTH_EXPIRED', 'Your session has expired. Please log in again.');
  }

  if (message.includes('invalid invite code') || (code === 'p0002' && message.includes('invite'))) {
    return new AppError(
      'INVALID_INVITE_CODE',
      "That invite code doesn't exist. Check it and try again.",
    );
  }

  if (message.includes('already an active member')) {
    return new AppError('ALREADY_MEMBER', 'You are already an active member of this community.');
  }

  if (message.includes('community not found')) {
    return new AppError('COMMUNITY_NOT_FOUND', 'That community could not be found.');
  }

  if (message.includes('active community membership required')) {
    return new AppError('ACCESS_REVOKED', 'You no longer have access to this community.');
  }

  if (message.includes('not authorized to view this post')) {
    return new AppError('POST_NOT_FOUND', 'This post is no longer available.');
  }

  if (message.includes('post not found')) {
    return new AppError('POST_NOT_FOUND', 'This post is no longer available.');
  }

  if (message.includes('invalid vote value')) {
    return new AppError('INVALID_VOTE', 'Could not record that vote. Please try again.');
  }

  if (message.includes('not allowed')) {
    return new AppError('NOT_ALLOWED', 'You do not have permission to perform this action.');
  }

  if (message.includes('already closed')) {
    return new AppError('POST_CLOSED', 'This issue is closed and cannot be updated further.');
  }

  if (message.includes('invalid status transition')) {
    return new AppError('INVALID_TRANSITION', 'That status change is not allowed.');
  }

  if (message.includes('note is required when rejecting')) {
    return new AppError('NOTE_REQUIRED', 'A note is required when rejecting a report.');
  }

  if (message.includes('note must be 500 characters')) {
    return new AppError('INVALID_NOTE', 'Note must be 500 characters or fewer.');
  }

  if (
    message.includes('resolution photo is only allowed') ||
    message.includes('invalid resolution photo path')
  ) {
    return new AppError('INVALID_RESOLUTION_PHOTO', 'The resolution photo could not be saved.');
  }

  if (message.includes('no changes provided')) {
    return new AppError('NO_CHANGES', 'Please change the status, urgency, or add a note.');
  }

  if (message.includes('invalid filter')) {
    return new AppError('INVALID_FILTER', 'Could not load that filter. Please try again.');
  }

  if (message.includes('only pending requests can be approved')) {
    return new AppError('ALREADY_APPROVED', 'This member is already active.');
  }

  if (
    message.includes('cannot remove yourself') ||
    message.includes('cannot remove the community admin')
  ) {
    return new AppError('CANNOT_REMOVE_ADMIN', 'The community Admin cannot be removed.');
  }

  if (message.includes('membership not found')) {
    return new AppError('MEMBERSHIP_NOT_FOUND', 'That member is no longer in this community.');
  }

  if (message.includes('could not generate a unique invite code')) {
    return new AppError('INVITE_REGEN_FAILED', 'Could not generate a new code. Please try again.');
  }

  if (message.includes('invalid photo path')) {
    return new AppError('INVALID_PHOTO_PATH', 'The attached photo could not be saved.');
  }

  if (message.includes('post description must be between 10 and 500')) {
    return new AppError(
      'INVALID_POST_BODY',
      'Post description must be between 10 and 500 characters.',
    );
  }

  if (message.includes('custom category must be between 2 and 30')) {
    return new AppError(
      'INVALID_CUSTOM_CATEGORY',
      'Custom category must be between 2 and 30 characters.',
    );
  }

  if (
    code === 'email_not_confirmed' ||
    message.includes('email not confirmed') ||
    message.includes('confirm your email')
  ) {
    return new AppError(
      'EMAIL_NOT_CONFIRMED',
      'Please verify your email address before logging in.',
    );
  }

  if (
    code === 'invalid_credentials' ||
    message.includes('invalid login credentials') ||
    message.includes('invalid email or password')
  ) {
    return new AppError('INVALID_CREDENTIALS', 'Incorrect email or password.');
  }

  if (
    status === 429 ||
    code === 'over_request_rate_limit' ||
    code === 'over_email_send_rate_limit' ||
    code === 'over_sms_send_rate_limit' ||
    message.includes('rate limit') ||
    message.includes('too many requests') ||
    message.includes('only request this after')
  ) {
    return new AppError('RATE_LIMITED', 'Too many attempts. Please wait a minute and try again.');
  }

  if (
    code === 'otp_expired' ||
    code === 'otp_disabled' ||
    message.includes('token has expired') ||
    (message.includes('otp') && (message.includes('invalid') || message.includes('expired'))) ||
    (message.includes('token') && (message.includes('invalid') || message.includes('expired')))
  ) {
    return new AppError('INVALID_OTP', 'That code is invalid or has expired.');
  }

  if (
    (name === 'authretryablefetcherror' &&
      (status === undefined ||
        status === 0 ||
        status === 502 ||
        status === 503 ||
        status === 504)) ||
    status === 0 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    name === 'aborterror' ||
    message.includes('network request failed') ||
    message.includes('failed to fetch') ||
    message.includes('network error') ||
    message.includes('fetch failed') ||
    message.includes('failed to connect') ||
    message.includes('request aborted') ||
    message.includes('timed out') ||
    message.includes('timeout') ||
    message.includes('etimedout') ||
    message.includes('econnrefused')
  ) {
    return new AppError('NETWORK_ERROR', "Can't reach the server. Check your connection.");
  }

  return new AppError('UNKNOWN_ERROR', 'Something went wrong. Please try again.');
}
