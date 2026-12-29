import { BadRequestException } from '@nestjs/common';

export function assertPositiveInt(raw: unknown, fieldName: string): number {
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) {
    throw new BadRequestException(`${fieldName} must be a positive integer`);
  }
  return num;
}

export function toIsoDateOnly(value: unknown): string {
  if (value instanceof Date) {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, '0');
    const d = String(value.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return typeof value === 'string' ? value.slice(0, 10) : '';
}
