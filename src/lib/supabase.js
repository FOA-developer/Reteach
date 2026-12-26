import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

// null until Supabase is set up. The app then saves work in this browser only.
export const supabase = url && key ? createClient(url, key) : null
