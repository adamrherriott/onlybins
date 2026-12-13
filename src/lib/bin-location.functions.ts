import { createServerFn } from "@tanstack/react-start";
import { attachVotingAuth } from "@/integrations/supabase/voting-auth";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { locationChange } from "./bin-location";

export const updateBinLocation = createServerFn({ method: "POST" })
  .middleware([attachVotingAuth, requireSupabaseAuth])
  .validator((input: unknown) => locationChange.parse(input))
  .handler(async ({ context, data }) => {
    const { saveBinLocation } = await import("./bin-location.server");
    return saveBinLocation(context.supabase, context.userId, data);
  });

export const updateAdminBinLocation = createServerFn({ method: "POST" })
  .middleware([attachVotingAuth, requireSupabaseAuth])
  .validator((input: unknown) => locationChange.parse(input))
  .handler(async ({ context, data }) => {
    const { saveAdminBinLocation } = await import("./bin-location.server");
    return saveAdminBinLocation(context.supabase, context.userId, data);
  });
