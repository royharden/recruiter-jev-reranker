import type { SupabaseClient } from '@supabase/supabase-js';
export const isSupabaseConfigured = false;
export const supabase: SupabaseClient | null = null;

export class DailyLimitError extends Error {
  constructor() {
    super('daily_limit');
    this.name = 'DailyLimitError';
  }
}

export class FunctionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FunctionError';
  }
}

export async function invokeFunction<T>(
  name: string,
  body: Record<string, unknown>,
  headers?: Record<string, string>,
): Promise<T> {
  void name; void body; void headers;
  throw new FunctionError('Offline edition');
}
