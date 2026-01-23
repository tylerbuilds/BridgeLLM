/**
 * Plug-In Assistant Connector SDK - Utilities
 *
 * Helper functions for building custom connectors.
 */

/**
 * Extract content from a response object that may use various field names.
 *
 * Common AI APIs return responses with different field names for the content.
 * This function tries common field names to extract the actual response text.
 *
 * @param data - The response data (can be string, object, or unknown)
 * @returns The extracted content string
 *
 * @example
 * ```typescript
 * const content = extractContent({ response: 'Hello!' });  // 'Hello!'
 * const content = extractContent({ content: 'Hi there' }); // 'Hi there'
 * const content = extractContent({ delta: { content: 'Streaming...' } }); // 'Streaming...'
 * ```
 */
export function extractContent(data: unknown): string {
  // Handle string directly
  if (typeof data === 'string') {
    return data;
  }

  // Handle null/undefined
  if (data === null || data === undefined) {
    return '';
  }

  // Handle non-objects
  if (typeof data !== 'object') {
    return String(data);
  }

  const obj = data as Record<string, unknown>;

  // Try common response field names
  if (typeof obj.content === 'string') return obj.content;
  if (typeof obj.response === 'string') return obj.response;
  if (typeof obj.message === 'string') return obj.message;
  if (typeof obj.text === 'string') return obj.text;
  if (typeof obj.output === 'string') return obj.output;
  if (typeof obj.result === 'string') return obj.result;

  // Handle MCP-style content object
  if (obj.content && typeof obj.content === 'object') {
    const content = obj.content as Record<string, unknown>;
    if (content.type === 'text' && typeof content.text === 'string') {
      return content.text;
    }
  }

  // Handle OpenAI-style delta for streaming
  if (obj.delta && typeof obj.delta === 'object') {
    const delta = obj.delta as Record<string, unknown>;
    if (typeof delta.content === 'string') return delta.content;
  }

  // Handle OpenAI-style choices array
  if (Array.isArray(obj.choices) && obj.choices.length > 0) {
    const choice = obj.choices[0] as Record<string, unknown>;
    if (typeof choice.message === 'object' && choice.message) {
      const message = choice.message as Record<string, unknown>;
      if (typeof message.content === 'string') return message.content;
    }
    if (typeof choice.delta === 'object' && choice.delta) {
      const delta = choice.delta as Record<string, unknown>;
      if (typeof delta.content === 'string') return delta.content;
    }
  }

  // Fallback to JSON string
  return JSON.stringify(data);
}

/**
 * Parse Server-Sent Events (SSE) data from a streaming response line.
 *
 * @param line - A single line from the SSE stream
 * @returns The parsed data or null if not a data line
 *
 * @example
 * ```typescript
 * const data = parseSSELine('data: {"content": "Hello"}');
 * // { content: 'Hello' }
 *
 * const done = parseSSELine('data: [DONE]');
 * // null (indicates stream end)
 * ```
 */
export function parseSSELine(line: string): unknown | null {
  if (!line.startsWith('data: ')) {
    return null;
  }

  const data = line.slice(6).trim();

  // Check for stream end marker
  if (data === '[DONE]') {
    return null;
  }

  try {
    return JSON.parse(data);
  } catch {
    // Not JSON, return raw string
    return data;
  }
}

/**
 * Parse multiple SSE lines and extract content.
 *
 * @param text - Raw SSE text that may contain multiple lines
 * @returns Array of extracted content strings
 *
 * @example
 * ```typescript
 * const chunks = parseSSEChunks('data: {"content": "Hello"}\n\ndata: {"content": " World"}');
 * // ['Hello', ' World']
 * ```
 */
export function parseSSEChunks(text: string): string[] {
  const chunks: string[] = [];
  const lines = text.split('\n');

  for (const line of lines) {
    const data = parseSSELine(line);
    if (data !== null) {
      const content = extractContent(data);
      if (content) {
        chunks.push(content);
      }
    }
  }

  return chunks;
}

/**
 * Create a streaming response handler for ReadableStream.
 *
 * This utility helps process streaming responses from fetch requests.
 *
 * @param body - The ReadableStream from a fetch response
 * @param onChunk - Callback for each content chunk
 * @param onDone - Callback when stream ends
 * @param onError - Optional callback for errors
 *
 * @example
 * ```typescript
 * const response = await fetch(url, { method: 'POST', body: JSON.stringify(data) });
 *
 * if (response.body) {
 *   await handleStreamingResponse(
 *     response.body,
 *     (chunk) => console.log('Chunk:', chunk),
 *     () => console.log('Done!'),
 *     (error) => console.error('Error:', error)
 *   );
 * }
 * ```
 */
export async function handleStreamingResponse(
  body: ReadableStream<Uint8Array>,
  onChunk: (content: string) => void,
  onDone: () => void,
  onError?: (error: Error) => void
): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();

  try {
    while (true) {
      const { done, value } = await reader.read();

      if (done) {
        onDone();
        break;
      }

      const text = decoder.decode(value, { stream: true });
      const chunks = parseSSEChunks(text);

      for (const chunk of chunks) {
        onChunk(chunk);
      }
    }
  } catch (error) {
    if (onError) {
      onError(error instanceof Error ? error : new Error(String(error)));
    } else {
      throw error;
    }
  } finally {
    reader.releaseLock();
  }
}

/**
 * Create a JSON message payload for sending to the backend.
 *
 * @param text - The message text
 * @param options - Additional options
 * @returns A JSON string ready to send
 *
 * @example
 * ```typescript
 * const payload = createMessagePayload('Hello', { stream: true });
 * // '{"message":"Hello","stream":true,"timestamp":1234567890}'
 * ```
 */
export function createMessagePayload(
  text: string,
  options: {
    stream?: boolean;
    role?: 'user' | 'assistant' | 'system';
    includeTimestamp?: boolean;
  } = {}
): string {
  const payload: Record<string, unknown> = {
    message: text,
  };

  if (options.stream !== undefined) {
    payload.stream = options.stream;
  }

  if (options.role) {
    payload.role = options.role;
  }

  if (options.includeTimestamp !== false) {
    payload.timestamp = Date.now();
  }

  return JSON.stringify(payload);
}

/**
 * Create a WebSocket message payload.
 *
 * @param type - The message type (e.g., 'message', 'ping')
 * @param content - The message content
 * @returns A JSON string ready to send over WebSocket
 *
 * @example
 * ```typescript
 * const payload = createWebSocketPayload('message', 'Hello');
 * // '{"type":"message","content":"Hello","timestamp":1234567890}'
 * ```
 */
export function createWebSocketPayload(
  type: string,
  content: string
): string {
  return JSON.stringify({
    type,
    content,
    timestamp: Date.now(),
  });
}

/**
 * Retry a function with exponential backoff.
 *
 * @param fn - The async function to retry
 * @param options - Retry options
 * @returns The result of the function
 * @throws The last error if all retries fail
 *
 * @example
 * ```typescript
 * const result = await retry(
 *   () => fetch(url),
 *   { maxAttempts: 3, baseDelay: 1000 }
 * );
 * ```
 */
export async function retry<T>(
  fn: () => Promise<T>,
  options: {
    maxAttempts?: number;
    baseDelay?: number;
    maxDelay?: number;
    shouldRetry?: (error: Error) => boolean;
  } = {}
): Promise<T> {
  const maxAttempts = options.maxAttempts ?? 3;
  const baseDelay = options.baseDelay ?? 1000;
  const maxDelay = options.maxDelay ?? 30000;
  const shouldRetry = options.shouldRetry ?? (() => true);

  let lastError: Error | undefined;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      if (attempt === maxAttempts || !shouldRetry(lastError)) {
        throw lastError;
      }

      // Exponential backoff with jitter
      const delay = Math.min(
        baseDelay * Math.pow(2, attempt - 1) + Math.random() * 100,
        maxDelay
      );

      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError;
}

/**
 * Debounce a function call.
 *
 * @param fn - The function to debounce
 * @param delay - Delay in milliseconds
 * @returns A debounced version of the function
 *
 * @example
 * ```typescript
 * const debouncedSearch = debounce((query: string) => search(query), 300);
 * ```
 */
export function debounce<T extends (...args: Parameters<T>) => void>(
  fn: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  return (...args: Parameters<T>) => {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
    timeoutId = setTimeout(() => fn(...args), delay);
  };
}

/**
 * Check if a URL is valid and uses a supported protocol.
 *
 * @param url - The URL to validate
 * @param allowedProtocols - List of allowed protocols (default: http, https, ws, wss)
 * @returns Whether the URL is valid
 *
 * @example
 * ```typescript
 * isValidUrl('https://api.example.com');  // true
 * isValidUrl('ws://localhost:8080');       // true
 * isValidUrl('ftp://files.example.com');  // false (protocol not allowed)
 * ```
 */
export function isValidUrl(
  url: string,
  allowedProtocols: string[] = ['http:', 'https:', 'ws:', 'wss:']
): boolean {
  try {
    const parsed = new URL(url);
    return allowedProtocols.includes(parsed.protocol);
  } catch {
    return false;
  }
}
