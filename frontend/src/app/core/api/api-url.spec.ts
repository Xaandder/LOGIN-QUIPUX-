import { afterEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { apiBaseUrl } from './api-url';

const ORIGINAL_API_URL = environment.apiUrl;
const ORIGINAL_API_PORT = environment.apiPort;

describe('apiBaseUrl', () => {
  afterEach(() => {
    environment.apiUrl = ORIGINAL_API_URL;
    environment.apiPort = ORIGINAL_API_PORT;
    vi.unstubAllGlobals();
  });

  it('usa el host de location con el puerto de environment cuando apiUrl está vacía', () => {
    environment.apiUrl = '';
    environment.apiPort = 3000;
    vi.stubGlobal('location', { protocol: 'http:', hostname: '192.168.1.20' });

    expect(apiBaseUrl()).toBe('http://192.168.1.20:3000');
  });

  it('conserva el protocolo de la página al construir la URL', () => {
    environment.apiUrl = '';
    environment.apiPort = 4100;
    vi.stubGlobal('location', { protocol: 'https:', hostname: 'juego.local' });

    expect(apiBaseUrl()).toBe('https://juego.local:4100');
  });

  it('usa apiUrl cuando está definida, aunque location tenga otro host', () => {
    environment.apiUrl = 'https://api.ejemplo.test';
    environment.apiPort = 3000;
    vi.stubGlobal('location', { protocol: 'http:', hostname: '192.168.1.20' });

    expect(apiBaseUrl()).toBe('https://api.ejemplo.test');
  });
});
