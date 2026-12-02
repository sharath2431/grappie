// Everything the server does with Supabase. We always act AS the logged-in user (their token),
// so Row Level Security applies: a user can only ever reach their own rows.
import { createClient } from '@supabase/supabase-js';
import { AppError } from '../errors.js';

export interface SessionInsert {
  language: string;
  interview_type: string;
  target_role: string | null;
  target_company: string | null;
  model: string;
  duration_seconds: number;
  overall_score: number;
  answer_quality: number;
  completion: number;
  delivery: unknown; // camera + speech numbers (JSON)
  summary: unknown; // strengths, weaknesses, improvements, verdict (JSON)
  items: unknown; // questions, answers, per-answer feedback (JSON)
}

export interface SessionRow extends SessionInsert {
  id: string;
  created_at: string;
}

const LIST_COLUMNS =
  'id, created_at, language, interview_type, target_role, target_company, model, duration_seconds, overall_score, answer_quality, completion';

export function createSupabaseService({ supabaseUrl, supabaseAnonKey }: { supabaseUrl: string; supabaseAnonKey: string }) {
  const clientFor = (token: string) =>
    createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });

  const dbError = (error: { message?: string; code?: string }, what: string) =>
    new AppError(500, 'DATABASE_ERROR', `Database error while ${what}: ${error.message || error.code || 'no details'}`);

  return {
    async saveFeedback(token: string, row: { rating: number; message: string; page: string; language: string }) {
      // No .select() after insert: the user may add feedback but is not allowed to read it back
      const { error } = await clientFor(token).from('feedback').insert(row);
      if (error) throw dbError(error, 'saving feedback');
    },

    async verifyUser(token: string) {
      if (!supabaseUrl || !supabaseAnonKey) {
        throw new AppError(500, 'CONFIG_MISSING', 'Server is not configured: Supabase URL or key is missing.');
      }
      const { data, error } = await clientFor(token).auth.getUser(token);
      // 401/403 = the token is really invalid or expired -> "please log in again".
      // Anything else (wrong Supabase URL/key on the server, network) is a SERVER problem: say so clearly.
      if (error && error.status !== 401 && error.status !== 403) {
        console.error('[auth] login check failed:', error.status, error.message);
        throw new AppError(502, 'AUTH_CHECK_FAILED', `The server could not check your login with Supabase (${error.status ?? 'no status'}: ${error.message}). Check SUPABASE settings on the server.`);
      }
      return error || !data.user ? null : { id: data.user.id, email: data.user.email };
    },

    async countToday(token: string, userId: string) {
      const start = new Date();
      start.setUTCHours(0, 0, 0, 0);
      const { count, error } = await clientFor(token)
        .from('usage_events')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
        .gte('created_at', start.toISOString());
      if (error) throw dbError(error, 'counting usage');
      return count ?? 0;
    },

    async logUsage(token: string, userId: string) {
      const { error } = await clientFor(token).from('usage_events').insert({ user_id: userId });
      if (error) throw dbError(error, 'logging usage');
    },

    sessions: {
      async insert(token: string, row: SessionInsert) {
        const { data, error } = await clientFor(token).from('interview_sessions').insert(row).select('id, created_at').single();
        if (error) throw dbError(error, 'saving the interview');
        return data as { id: string; created_at: string };
      },
      async list(token: string, { limit, before }: { limit: number; before?: string }) {
        let query = clientFor(token)
          .from('interview_sessions')
          .select(LIST_COLUMNS)
          .order('created_at', { ascending: false })
          .limit(limit + 1);
        if (before) query = query.lt('created_at', before);
        const { data, error } = await query;
        if (error) throw dbError(error, 'loading interviews');
        return data as unknown as SessionRow[];
      },
      async get(token: string, id: string) {
        const { data, error } = await clientFor(token).from('interview_sessions').select('*').eq('id', id).maybeSingle();
        if (error) throw dbError(error, 'loading the interview');
        return data as SessionRow | null;
      },
      async remove(token: string, id: string) {
        const { data, error } = await clientFor(token).from('interview_sessions').delete().eq('id', id).select('id');
        if (error) throw dbError(error, 'deleting the interview');
        return data.length;
      },
      async removeAll(token: string, userId: string) {
        const { data, error } = await clientFor(token).from('interview_sessions').delete().eq('user_id', userId).select('id');
        if (error) throw dbError(error, 'deleting your data');
        return data.length;
      },
    },
  };
}
