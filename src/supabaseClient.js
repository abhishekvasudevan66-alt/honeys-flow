import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://fpvdfkcdpbqmsxlxcxka.supabase.co'
const supabaseKey = 'sb_publishable_lh31O89herWnWantHhj4nA_a03g495x'

export const supabase = createClient(supabaseUrl, supabaseKey)