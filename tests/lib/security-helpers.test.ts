import { afterEach, describe, expect, it } from 'vitest';
import { escapeHtml, escapeHtmlMultiline, safeHref } from '@/lib/html-escape';
import { getClientIP } from '@/lib/rate-limit';
import { isPublicPath } from '@/lib/middleware-auth';
import { sanitizeSpreadsheetCell, toCsv } from '@/lib/exportData';

describe('escapeHtml', () => {
  it('escapa i caratteri HTML', () => {
    expect(escapeHtml('<img src=x onerror="alert(1)">')).toBe(
      '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;'
    );
    expect(escapeHtml("O'Brien & figli")).toBe('O&#39;Brien &amp; figli');
  });

  it('gestisce null/undefined', () => {
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml(undefined)).toBe('');
  });

  it('converte gli a-capo dopo aver escapato', () => {
    expect(escapeHtmlMultiline('riga <1>\nriga 2')).toBe('riga &lt;1&gt;<br/>riga 2');
  });

  it('accetta solo link http(s)', () => {
    expect(safeHref('https://app.example.com/foto?a=1&b=2')).toBe(
      'https://app.example.com/foto?a=1&amp;b=2'
    );
    expect(safeHref('javascript:alert(1)')).toBe('#');
  });
});

describe('getClientIP', () => {
  const original = process.env.TRUSTED_PROXY_COUNT;
  afterEach(() => {
    if (original === undefined) delete process.env.TRUSTED_PROXY_COUNT;
    else process.env.TRUSTED_PROXY_COUNT = original;
  });

  const req = (headers: Record<string, string>) => new Request('http://localhost/', { headers });

  it('con un proxy fidato usa l’ultimo hop, non quello scelto dal client', () => {
    delete process.env.TRUSTED_PROXY_COUNT;
    expect(getClientIP(req({ 'x-forwarded-for': '6.6.6.6, 203.0.113.7' }))).toBe('203.0.113.7');
    expect(getClientIP(req({ 'x-forwarded-for': '203.0.113.7' }))).toBe('203.0.113.7');
  });

  it('rispetta TRUSTED_PROXY_COUNT', () => {
    process.env.TRUSTED_PROXY_COUNT = '2';
    expect(getClientIP(req({ 'x-forwarded-for': '6.6.6.6, 203.0.113.7, 10.0.0.2' }))).toBe(
      '203.0.113.7'
    );
  });

  it('ripiega su x-real-ip e poi unknown', () => {
    expect(getClientIP(req({ 'x-real-ip': '198.51.100.1' }))).toBe('198.51.100.1');
    expect(getClientIP(req({}))).toBe('unknown');
  });
});

describe('isPublicPath', () => {
  it('match su confine di segmento', () => {
    expect(isPublicPath('/login')).toBe(true);
    expect(isPublicPath('/api/auth/login')).toBe(true);
    expect(isPublicPath('/icons/icon-192.png')).toBe(true);
    expect(isPublicPath('/loginfoo')).toBe(false);
    expect(isPublicPath('/api/auth/logout-all')).toBe(false);
    expect(isPublicPath('/rapportini')).toBe(false);
  });

  it('il cron è raggiungibile senza JWT (protetto da CRON_SECRET)', () => {
    expect(isPublicPath('/api/cron/scadenze')).toBe(true);
  });
});

describe('export fogli di calcolo', () => {
  it('neutralizza le formule', () => {
    expect(sanitizeSpreadsheetCell('=HYPERLINK("http://x")')).toBe('\'=HYPERLINK("http://x")');
    expect(sanitizeSpreadsheetCell('+39 333 1234567')).toBe("'+39 333 1234567");
    expect(sanitizeSpreadsheetCell('Mario')).toBe('Mario');
    expect(sanitizeSpreadsheetCell(42)).toBe(42);
    expect(sanitizeSpreadsheetCell(null)).toBe('');
  });

  it('genera CSV con escape e BOM', () => {
    const csv = toCsv([
      { Nome: 'Rossi, Mario', Note: 'dice "ciao"' },
      { Nome: 'Bianchi', Note: '' },
    ]);
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv.slice(1).split('\r\n')).toEqual([
      'Nome,Note',
      '"Rossi, Mario","dice ""ciao"""',
      'Bianchi,',
    ]);
  });
});
