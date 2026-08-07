import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://ucxnsrfaiidykoyvddec.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_1mECpGr5atf_nN0NmQsfSQ_qhEwwuSB";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// All app state is stored as one JSON blob in a single row of this table.
export const STATE_TABLE = "app_state";
export const STATE_ROW_ID = "main";
