import { createSupabaseServerClient } from '@/lib/supabase/server'
import type { VisitRepository } from '../repositories'
import type { VisitMark } from '../types'

type VisitMarkRow = {
  region_code: string
  level: number
  updated_at: string
}

/**
 * visit_marks 표를 직접 다룬다. 본인 행만 보이고 고쳐지는 것은 RLS가 막는다
 * (supabase/schema.sql §11). RPC가 없는 이유: 한 행 upsert/delete라 트랜잭션으로
 * 묶을 다른 쓰기가 없다.
 */
export const supabaseVisitRepo: VisitRepository = {
  async listMine(userId) {
    const supabase = await createSupabaseServerClient()
    const { data, error } = await supabase
      .from('visit_marks')
      .select('region_code, level, updated_at')
      .eq('user_id', userId)
      .returns<VisitMarkRow[]>()
    if (error) throw error
    return data.map((row) => ({
      regionCode: row.region_code,
      level: row.level as VisitMark['level'],
      updatedAt: row.updated_at,
    }))
  },

  async setMark(userId, regionCode, level) {
    const supabase = await createSupabaseServerClient()
    if (level === 0) {
      const { error } = await supabase
        .from('visit_marks')
        .delete()
        .eq('user_id', userId)
        .eq('region_code', regionCode)
      if (error) throw error
      return
    }
    const { error } = await supabase.from('visit_marks').upsert(
      {
        user_id: userId,
        region_code: regionCode,
        level,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,region_code' },
    )
    if (error) throw error
  },
}
