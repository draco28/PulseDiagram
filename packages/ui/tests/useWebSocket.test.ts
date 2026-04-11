import { describe, expect, it } from 'vitest';
import { parseWsMessage, defaultWebSocketUrl } from '../src/hooks/useWebSocket.js';

describe('parseWsMessage', () => {
  it('parses a valid JSON message with a type', () => {
    const raw = JSON.stringify({ type: 'diagram_deleted', diagramId: 'd1' });
    const parsed = parseWsMessage(raw);
    expect(parsed).toEqual({ type: 'diagram_deleted', diagramId: 'd1' });
  });

  it('returns undefined for non-string input', () => {
    expect(parseWsMessage(42)).toBeUndefined();
    expect(parseWsMessage(undefined)).toBeUndefined();
  });

  it('returns undefined for invalid JSON', () => {
    expect(parseWsMessage('{not json}')).toBeUndefined();
  });

  it('returns undefined for JSON without a type field', () => {
    expect(parseWsMessage('{"foo":1}')).toBeUndefined();
  });
});

describe('defaultWebSocketUrl', () => {
  it('builds a ws:// URL from the window location', () => {
    // jsdom provides window.location — default is http://localhost
    const url = defaultWebSocketUrl();
    expect(url).toMatch(/^ws:\/\//);
    expect(url).toContain('/ws');
  });
});
