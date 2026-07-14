import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.110.5';

const SUPABASE_URL = 'https://quxznzvuuendhnflupbk.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InF1eHpuenZ1dWVuZGhuZmx1cGJrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQwMzEwOTMsImV4cCI6MjA5OTYwNzA5M30.5T0cL_s5Gkg7_fbr29yDhka_bAUfCcL18qGGz1PD0jQ';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
});
