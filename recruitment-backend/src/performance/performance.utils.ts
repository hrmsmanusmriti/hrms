import { BadRequestException } from '@nestjs/common';

export function assertPositiveInt(raw: unknown, fieldName: string): number {
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) {
    throw new BadRequestException(`${fieldName} must be a positive integer`);
  }
  return num;
}
