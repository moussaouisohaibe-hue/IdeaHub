
import { createClient } from
  'https://esm.sh/@supabase/supabase-js@2';

  const SUPABASE_URL = 'https://fvnuikvbhbuknwutsvyq.supabase.co';
const SUPABASE_KEY = 'sb_publishable_DUpeqv2xUrXwRCFdvBrCvQ_4KEsyUxA';

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);
