import { createClient } from '@supabase/supabase-js';
window.supabase = { ...(window.supabase || {}), createClient };
