import { createClient as createServerSupabase } from "@/lib/supabase/server";

export type StorageBucket =
  | "invoice-documents"
  | "expense-receipts"
  | "payment-proofs"
  | "worker-documents"
  | "internship-resumes";

/**
 * Generate a private pre-signed download URL for a file in an admin-protected bucket.
 * Default expiration is 15 minutes (900 seconds) matching confidential financial access window.
 */
export async function getSignedDocumentUrl(
  bucket: StorageBucket,
  path: string,
  expiresInSeconds: number = 900
): Promise<{ signedUrl: string | null; error: string | null }> {
  try {
    const supabase = await createServerSupabase();
    if (!supabase) {
      // In demo/offline mode, return simulated signed asset URL
      return {
        signedUrl: `/mock-storage/${bucket}/${path}?signed_demo_token=valid&exp=${Date.now() + expiresInSeconds * 1000}`,
        error: null,
      };
    }

    const { data, error } = await supabase.storage
      .from(bucket)
      .createSignedUrl(path, expiresInSeconds);

    if (error) {
      return { signedUrl: null, error: error.message };
    }

    return { signedUrl: data.signedUrl, error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to generate signed document URL";
    return { signedUrl: null, error: message };
  }
}
