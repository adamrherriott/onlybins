import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { moderationAction } from "./moderation-cleanup";

export const moderateSubmission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => moderationAction.parse(input))
  .handler(async ({ data, context }) => {
    const { moderateWithCleanup } = await import("./moderation-cleanup.server");
    return moderateWithCleanup(
      context.supabase,
      context.userId,
      data,
      async () => {
        const { supabaseAdmin } =
          await import("@/integrations/supabase/client.server");
        void supabaseAdmin.storage; // Resolve required server configuration here.
        return supabaseAdmin;
      },
    );
  });

export const listPendingDeletions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { readPendingCleanups } = await import("./moderation-cleanup.server");
    return readPendingCleanups(context.supabase, context.userId);
  });
