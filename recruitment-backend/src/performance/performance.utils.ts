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

const KRA_TASK_STATUS_TEXT: Record<string, string> = {
  PENDING: 'Not Started',
  IN_PROGRESS: 'In Progress',
  COMPLETED: 'Completed',
};

export function formatKraProgressSummary(
  status: unknown,
  progressPercent: unknown,
  selfComments?: unknown,
): string {
  const statusKey =
    typeof status === 'string' ? status.trim().toUpperCase() : 'PENDING';
  const statusLabel = KRA_TASK_STATUS_TEXT[statusKey] || 'Not Started';
  const progressNum = Number(progressPercent ?? 0);
  const pct = Number.isFinite(progressNum) ? progressNum : 0;
  const notes = typeof selfComments === 'string' ? selfComments.trim() : '';
  const base = `${statusLabel} (${pct}%)`;
  return notes ? `${base} — ${notes}` : base;
}
