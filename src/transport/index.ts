import { getSupabaseClient } from '../lib/supabase';
import { localTransport } from './local';
import { createSupabaseTransport } from './supabase';
import { RoomTransport } from './types';

const supabaseClient = getSupabaseClient();

// Supabase when VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY are set, otherwise Local (system design 11.3)
export const transport: RoomTransport = supabaseClient ? createSupabaseTransport(supabaseClient) : localTransport;

export { generateRoomCode, generateToken } from './ids';
export type { CommandKind, RoomBundle, RoomCommand } from './types';
