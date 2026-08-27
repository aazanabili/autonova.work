export type ImportEventType = 'start' | 'progress' | 'done' | 'error' | 'cancelled';

export interface ImportStreamEvent {
  type: ImportEventType;
  step?: string;
  progress?: number;
  message?: string;
  detail?: string;
  done?: number;
  total?: number;
  importId?: string;
  previousId?: string;
  translationStatus?: string;
  translationError?: string;
  draft?: unknown;
  [key: string]: unknown;
}

export interface ImportBody {
  url: string;
  previousId?: string;
}

/**
 * Stream the Kleinaranzeigen import endpoint (Server-Sent Events) and invoke
 * `onEvent` for each parsed event. Aborting the provided signal cancels the
 * stream and emits a `cancelled` event.
 */
export async function streamImport(
  body: ImportBody,
  signal: AbortSignal,
  onEvent: (event: ImportStreamEvent) => void,
): Promise<void> {
  try {
    const res = await fetch('/api/admin/cars/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });

    if (!res.ok || !res.body || !res.headers.get('content-type')?.includes('text/event-stream')) {
      let message = '';
      try {
        message = (await res.json())?.error || '';
      } catch {
        // ignore — fall through to a generic message
      }
      onEvent({ type: 'error', message: message || 'network' });
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let idx: number;
      while ((idx = buffer.indexOf('\n\n')) !== -1) {
        const chunk = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);
        for (const line of chunk.split('\n')) {
          if (line.startsWith('data: ')) {
            try {
              onEvent(JSON.parse(line.slice(6)) as ImportStreamEvent);
            } catch {
              // skip malformed frame
            }
          }
        }
      }
    }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      onEvent({ type: 'cancelled' });
    } else {
      onEvent({ type: 'error', message: err instanceof Error ? err.message : 'network' });
    }
  }
}
