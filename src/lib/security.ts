/**
 * URL Validation Utility
 *
 * Security: Blocks internal/private IPs to prevent SSRF attacks.
 * This prevents the app from making requests to localhost, internal networks,
 * or cloud metadata endpoints that could expose sensitive information.
 */

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

/**
 * Validates an endpoint URL for security concerns.
 *
 * Blocks:
 * - Localhost variants (localhost, 127.0.0.1, ::1, etc.)
 * - Cloud metadata endpoints (169.254.169.254)
 * - Private IP ranges (10.x.x.x, 172.16-31.x.x, 192.168.x.x)
 * - Non-HTTPS/WSS in production
 *
 * @param url - The URL to validate
 * @returns Validation result with error message if invalid
 */
export function validateEndpointUrl(url: string): ValidationResult {
  try {
    const parsed = new URL(url);
    const hostname = parsed.hostname.toLowerCase();

    // Block localhost variants
    const localhost = ['localhost', '127.0.0.1', '0.0.0.0', '::1', '[::1]'];
    if (localhost.includes(hostname)) {
      return { valid: false, error: 'Localhost endpoints not allowed in production' };
    }

    // Block link-local and metadata IPs (AWS/GCP/Azure metadata service)
    if (hostname === '169.254.169.254') {
      return { valid: false, error: 'Metadata endpoint not allowed' };
    }

    // Block private IP ranges
    const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
    const match = hostname.match(ipv4);
    if (match) {
      const [, a, b] = match.map(Number);
      // 10.0.0.0/8
      if (a === 10) {
        return { valid: false, error: 'Private network endpoints not allowed' };
      }
      // 172.16.0.0/12
      if (a === 172 && b >= 16 && b <= 31) {
        return { valid: false, error: 'Private network endpoints not allowed' };
      }
      // 192.168.0.0/16
      if (a === 192 && b === 168) {
        return { valid: false, error: 'Private network endpoints not allowed' };
      }
    }

    // Require HTTPS/WSS in production
    if (import.meta.env.PROD && parsed.protocol !== 'https:' && parsed.protocol !== 'wss:') {
      return { valid: false, error: 'Secure connection (HTTPS/WSS) required' };
    }

    return { valid: true };
  } catch {
    return { valid: false, error: 'Invalid URL format' };
  }
}
