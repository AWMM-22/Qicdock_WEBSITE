export const MSG91_WIDGET_ID = '366c766c3058333538393031';
export const MSG91_TOKEN_AUTH = '602575TXfOUh62wx6b2a5d6fP1';

const MSG91_SCRIPT_URLS = [
  'https://verify.msg91.com/otp-provider.js',
  'https://verify.phone91.com/otp-provider.js',
];

export interface Msg91WidgetConfiguration {
  widgetId: string;
  tokenAuth: string;
  identifier?: string;
  exposeMethods?: boolean;
  captchaRenderId?: string;
  success?: (data: any) => void;
  failure?: (error: any) => void;
}

declare global {
  interface Window {
    initSendOTP?: (config: Msg91WidgetConfiguration) => void;
    sendOtp?: (
      identifier: string,
      success?: (data: any) => void,
      failure?: (error: any) => void
    ) => void;
    verifyOtp?: (
      otp: string | number,
      success?: (data: any) => void,
      failure?: (error: any) => void,
      reqId?: string
    ) => void;
    retryOtp?: (
      channel: string | null,
      success?: (data: any) => void,
      failure?: (error: any) => void,
      reqId?: string
    ) => void;
    getWidgetData?: () => any;
    isCaptchaVerified?: () => boolean;
  }
}

let scriptLoadPromise: Promise<void> | null = null;

/**
 * Loads the MSG91 OTP widget script once with automatic fallback
 * from verify.msg91.com to verify.phone91.com.
 */
export function loadMsg91WidgetScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('OTP widget can only run in the browser.'));
  }

  if (typeof window.initSendOTP === 'function') {
    return Promise.resolve();
  }

  if (scriptLoadPromise) {
    return scriptLoadPromise;
  }

  scriptLoadPromise = new Promise<void>((resolve, reject) => {
    let idx = 0;

    const attempt = () => {
      if (idx >= MSG91_SCRIPT_URLS.length) {
        scriptLoadPromise = null;
        reject(
          new Error(
            'Unable to load the OTP verification widget. Please check your connection or ad blocker and try again.'
          )
        );
        return;
      }

      const url = MSG91_SCRIPT_URLS[idx];
      const script = document.createElement('script');
      script.src = url;
      script.async = true;
      script.type = 'text/javascript';
      script.dataset.msg91OtpScript = 'true';

      script.onload = () => {
        if (typeof window.initSendOTP === 'function') {
          resolve();
        } else {
          idx += 1;
          attempt();
        }
      };

      script.onerror = () => {
        script.remove();
        idx += 1;
        attempt();
      };

      document.head.appendChild(script);
    };

    attempt();
  });

  return scriptLoadPromise;
}

/**
 * Formats an optional identifier for MSG91:
 * - Indian 10-digit mobile numbers -> "91XXXXXXXXXX" (country code, no "+")
 * - Numbers already including country code -> digits only (no "+")
 * - Emails -> trimmed lowercase email
 */
export function normalizeMsg91Identifier(input: string): string {
  const trimmed = String(input || '').trim();
  if (!trimmed) return '';
  if (trimmed.includes('@')) return trimmed.toLowerCase();

  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return `91${digits}`;
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return `91${digits.slice(1)}`;
  }
  return digits;
}

/**
 * Extracts the access token string from MSG91's widget success callback payload.
 */
export function extractMsg91AccessToken(data: any): string {
  if (!data) return '';
  if (typeof data === 'string') return data.trim();
  const candidate =
    data.message || data.accessToken || data['access-token'] || data.access_token || data.token || '';
  return typeof candidate === 'string' ? candidate.trim() : '';
}

export type Msg91FailureKind = 'expired' | 'cancelled' | 'invalid' | 'error';

export function classifyMsg91Failure(error: any): {
  kind: Msg91FailureKind;
  message: string;
} {
  const raw =
    typeof error === 'string'
      ? error
      : error?.message || error?.error || error?.reason || '';
  const text = String(raw || '').trim();
  const lower = text.toLowerCase();

  if (lower.includes('expir') || lower.includes('timeout') || lower.includes('timed out')) {
    return {
      kind: 'expired',
      message: 'Your OTP has expired. Please request a new OTP to continue.',
    };
  }
  if (lower.includes('close') || lower.includes('cancel') || lower.includes('abort')) {
    return {
      kind: 'cancelled',
      message: 'OTP verification was closed before completion. You can try again anytime.',
    };
  }
  if (lower.includes('invalid') || lower.includes('wrong') || lower.includes('mismatch')) {
    return {
      kind: 'invalid',
      message: 'That OTP code was invalid or expired. Please try again or request a new code.',
    };
  }
  return {
    kind: 'error',
    message: text || 'Could not complete OTP verification. Please try again.',
  };
}

/**
 * Ensures the MSG91 OTP script is loaded and opens the Default UI popup.
 * Uses boolean `exposeMethods: false` (never a placeholder string).
 */
export async function openMsg91OtpWidget(params: {
  identifier?: string;
  onSuccess: (accessToken: string, rawData: any) => void;
  onFailure: (error: any) => void;
}): Promise<void> {
  await loadMsg91WidgetScript();

  if (typeof window.initSendOTP !== 'function') {
    throw new Error('OTP verification widget failed to initialize.');
  }

  const normalizedIdentifier = normalizeMsg91Identifier(params.identifier || '');
  const configuration: Msg91WidgetConfiguration = {
    widgetId: MSG91_WIDGET_ID,
    tokenAuth: MSG91_TOKEN_AUTH,
    identifier: normalizedIdentifier || undefined,
    exposeMethods: false,
    success: (data: any) => {
      const token = extractMsg91AccessToken(data);
      if (!token) {
        params.onFailure(new Error('No verification token was returned by the OTP widget.'));
        return;
      }
      params.onSuccess(token, data);
    },
    failure: (error: any) => {
      params.onFailure(error);
    },
  };

  window.initSendOTP(configuration);
}
