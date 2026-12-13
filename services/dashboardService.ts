import { FunctionsHttpError } from '@supabase/supabase-js';
import { getSupabaseClient } from '@/template';

export interface DashboardSection {
  id: string;
  section_key: string;
  section_name: string;
  section_name_ar: string;
  description: string | null;
}

export interface GeneratedContent {
  id: string;
  user_id: string;
  section_id: string;
  title: string;
  content: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unable to complete the dashboard request';
}

export async function fetchDashboardSections(): Promise<{ data: DashboardSection[] | null; error: string | null }> {
  try {
    const { data, error } = await getSupabaseClient()
      .from('dashboard_sections')
      .select('id, section_key, section_name, section_name_ar, description')
      .order('section_name_ar');
    if (error) return { data: null, error: error.message };
    return { data: (data ?? []) as DashboardSection[], error: null };
  } catch (error) {
    return { data: null, error: getErrorMessage(error) };
  }
}

export async function generateContent(sectionKey: string, customPrompt?: string): Promise<{ data: string | null; error: string | null }> {
  if (!sectionKey.trim()) return { data: null, error: 'A dashboard section is required' };
  try {
    const { data, error } = await getSupabaseClient().functions.invoke('dashboard-ai', {
      body: { sectionKey, customPrompt },
    });
    if (error) {
      let message = error.message;
      if (error instanceof FunctionsHttpError) {
        try {
          const responseText = await error.context.text();
          message = `[Code: ${error.context.status}] ${responseText || message}`;
        } catch {
          // Preserve the original error when its response body cannot be read.
        }
      }
      return { data: null, error: message };
    }
    if (data?.error) return { data: null, error: String(data.error) };
    if (typeof data?.content !== 'string' || !data.content.trim()) {
      return { data: null, error: 'The content generation service returned no content' };
    }
    return { data: data.content, error: null };
  } catch (error) {
    return { data: null, error: getErrorMessage(error) };
  }
}

export async function saveGeneratedContent(
  sectionId: string,
  title: string,
  content: string,
  metadata: Record<string, unknown> = {},
): Promise<{ data: GeneratedContent | null; error: string | null }> {
  try {
    const supabase = getSupabaseClient();
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError) return { data: null, error: authError.message };
    if (!authData.user) return { data: null, error: 'User not authenticated' };
    const { data, error } = await supabase.from('generated_content').insert({
      user_id: authData.user.id,
      section_id: sectionId,
      title,
      content,
      metadata,
    }).select().single();
    if (error) return { data: null, error: error.message };
    return { data: data as GeneratedContent, error: null };
  } catch (error) {
    return { data: null, error: getErrorMessage(error) };
  }
}

export async function fetchUserContent(sectionId: string): Promise<{ data: GeneratedContent[] | null; error: string | null }> {
  try {
    const { data, error } = await getSupabaseClient().from('generated_content')
      .select('*').eq('section_id', sectionId).order('created_at', { ascending: false });
    if (error) return { data: null, error: error.message };
    return { data: (data ?? []) as GeneratedContent[], error: null };
  } catch (error) {
    return { data: null, error: getErrorMessage(error) };
  }
}

export async function deleteContent(contentId: string): Promise<{ error: string | null }> {
  try {
    const { error } = await getSupabaseClient().from('generated_content').delete().eq('id', contentId);
    return { error: error?.message ?? null };
  } catch (error) {
    return { error: getErrorMessage(error) };
  }
}
