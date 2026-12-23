import { CountryMode } from '../types';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const WEIGHTS = [3, 7, 11, 5, 13, 17, 19];

export interface CodeValidationResult {
  valid: boolean;
  normalized: string;
  reason?: 'empty' | 'format' | 'checksum';
}

function computeCheckChar(payload7: string): string {
  let sum = 0;
  for (let i = 0; i < 7; i++) {
    const idx = ALPHABET.indexOf(payload7[i]);
    if (idx === -1) return '';
    sum += idx * WEIGHTS[i];
  }
  return ALPHABET[(sum + 7) % ALPHABET.length];
}

export function formatActivationInput(raw: string): string {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  if (cleaned.length <= 4) return cleaned;
  return `${cleaned.slice(0, 4)}-${cleaned.slice(4)}`;
}

export function validateActivationCode(raw: string): CodeValidationResult {
  const trimmed = raw.trim().toUpperCase();
  if (!trimmed) {
    return { valid: false, normalized: '', reason: 'empty' };
  }

  const compact = trimmed.replace(/-/g, '');
  if (!/^[A-Z2-9]{8}$/.test(compact) || compact.includes('O') || compact.includes('I')) {
    return { valid: false, normalized: formatActivationInput(trimmed), reason: 'format' };
  }

  const payload = compact.slice(0, 7);
  const providedCheck = compact[7];
  const expectedCheck = computeCheckChar(payload);

  if (!expectedCheck || providedCheck !== expectedCheck) {
    return { valid: false, normalized: `${compact.slice(0, 4)}-${compact.slice(4)}`, reason: 'checksum' };
  }

  return {
    valid: true,
    normalized: `${compact.slice(0, 4)}-${compact.slice(4)}`,
  };
}

export function generateActivationCode(): string {
  let payload = '';
  const randomValues = new Uint32Array(7);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(randomValues);
  } else {
    for (let i = 0; i < 7; i++) {
      randomValues[i] = Math.floor(Math.random() * 100000);
    }
  }
  for (let i = 0; i < 7; i++) {
    payload += ALPHABET[randomValues[i] % ALPHABET.length];
  }
  const check = computeCheckChar(payload);
  const full = payload + check;
  return `${full.slice(0, 4)}-${full.slice(4)}`;
}

export interface DetectedCountryInfo {
  code: string;
  isCuba: boolean;
  reliable: boolean;
  sourceLabel: string;
}

export function detectDeviceCountry(): DetectedCountryInfo {
  const locale = (typeof navigator !== 'undefined' && navigator.language) || 'es';
  const regionMatch = locale.match(/[-_]([A-Za-z]{2})$/);
  const tz =
    typeof Intl !== 'undefined'
      ? Intl.DateTimeFormat().resolvedOptions().timeZone || ''
      : '';

  if (regionMatch) {
    const region = regionMatch[1].toUpperCase();
    return {
      code: region,
      isCuba: region === 'CU',
      reliable: true,
      sourceLabel: `Idioma del dispositivo (${locale})`,
    };
  }

  if (tz === 'America/Havana') {
    return {
      code: 'CU',
      isCuba: true,
      reliable: true,
      sourceLabel: 'Zona horaria (America/Havana)',
    };
  }

  return {
    code: 'INTL',
    isCuba: false,
    reliable: false,
    sourceLabel: `No concluyente (${locale})`,
  };
}

export function resolveEffectiveCountry(override: CountryMode): DetectedCountryInfo {
  if (override === 'CU') {
    return {
      code: 'CU',
      isCuba: true,
      reliable: true,
      sourceLabel: 'Seleccionado manualmente (Cuba)',
    };
  }
  if (override === 'OTHER') {
    return {
      code: 'INTL',
      isCuba: false,
      reliable: true,
      sourceLabel: 'Seleccionado manualmente (Internacional)',
    };
  }
  return detectDeviceCountry();
}
