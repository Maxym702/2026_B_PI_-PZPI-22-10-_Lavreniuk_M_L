import { useCallback } from 'react';
import { useToast } from '../components/ui/ToastProvider';
import { ApiErrorLike } from '../api/client';

function hasUserMessage(error: unknown): error is ApiErrorLike {
  return typeof error === 'object' && error !== null && typeof (error as ApiErrorLike).userMessage === 'string';
}

/**
 * Surfaces API errors to the user via the app's toast system instead of failing silently.
 * `client.ts` already attaches a human-readable `userMessage` to every rejected request;
 * this just routes it to the one place users actually look.
 */
export function useApiError() {
  const { showToast } = useToast();

  const showError = useCallback(
    (error: unknown) => {
      const message = hasUserMessage(error) ? error.userMessage : 'Сталася помилка';
      showToast('error', message);
    },
    [showToast],
  );

  return { showError };
}
