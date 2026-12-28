import { ConfirmationStatus } from "@/components/confirmation-feedback";
import { PushChoices } from "./push-choices";
import { useEffect, useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { emailUpdatesLabel } from "@/lib/communication-preferences";
import { useAuth } from "@/hooks/use-auth";
import { getPushPublicKey } from "@/lib/push.functions";

const db = supabase as unknown as SupabaseClient;
const workerPath = "/push-sw.js";

function promptKey(userId: string) {
  return `onlybins-push-intro:${userId}`;
}

function rememberPushChoice(userId: string) {
  try {
    window.localStorage.setItem(promptKey(userId), "seen");
  } catch {
    // The current session can continue if the device blocks storage.
  }
}

function useDevicePush(userId: string) {
  const client = useQueryClient();
  const [registration, setRegistration] = useState<{
    active: ServiceWorkerRegistration;
    publicKey: string;
  }>();
  const [pushStatus, setPushStatus] = useState("Checking push availability…");

  useEffect(() => {
    let cancelled = false;
    async function prepare() {
      if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) {
        setPushStatus(
          "Push is unavailable here. On iPhone or iPad, try opening OnlyBins from your Home Screen.",
        );
        return;
      }
      const publicKey = await getPushPublicKey();
      if (!publicKey) {
        if (!cancelled) setPushStatus("Push notifications are awaiting setup.");
        return;
      }
      const existing = await navigator.serviceWorker.getRegistration("/");
      if (existing?.active && new URL(existing.active.scriptURL).pathname !== workerPath) {
        throw new Error("A different service worker is active.");
      }
      await navigator.serviceWorker.register(workerPath, { updateViaCache: "none" });
      const active = await navigator.serviceWorker.ready;
      if (!cancelled) {
        setRegistration({ active, publicKey });
        setPushStatus("");
      }
    }
    void prepare().catch(() => {
      if (!cancelled) setPushStatus("Push setup failed here. Refresh the page to try again.");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const key = ["push-device", userId];
  const device = useQuery({
    queryKey: key,
    enabled: !!registration,
    queryFn: async () => {
      const subscription = await registration!.active.pushManager.getSubscription();
      if (!subscription) return { enabled: false, subscription: null };
      const { data, error } = await db
        .from("push_subscriptions")
        .select("endpoint")
        .eq("user_id", userId)
        .eq("endpoint", subscription.endpoint)
        .maybeSingle();
      if (error) throw error;
      return { enabled: !!data, subscription };
    },
  });
  const push = useMutation({
    mutationFn: async (enable: boolean) => {
      if (!registration) return;
      const existing = device.data?.subscription;
      if (!enable) {
        if (!existing) return;
        const { error } = await db
          .from("push_subscriptions")
          .delete()
          .eq("user_id", userId)
          .eq("endpoint", existing.endpoint);
        if (error) throw error;
        await existing.unsubscribe();
        return;
      }
      if (Notification.permission === "denied") {
        throw new Error(
          "Notifications are blocked. Allow them in your browser or device settings first.",
        );
      }
      if (existing && !(await existing.unsubscribe())) {
        throw new Error("Could not replace the previous subscription. Refresh and try again.");
      }
      const subscription = await registration.active.pushManager
        .subscribe({
          userVisibleOnly: true,
          applicationServerKey: registration.publicKey,
        })
        .catch(() => {
          throw new Error(
            "Push notifications are off. Check your device permissions and try again.",
          );
        });
      const { p256dh, auth } = subscription.toJSON().keys ?? {};
      const { error } = await db.from("push_subscriptions").insert({
        user_id: userId,
        endpoint: subscription.endpoint,
        p256dh,
        auth,
      });
      if (error) {
        await subscription.unsubscribe().catch(() => false);
        throw new Error("Could not save your push subscription. Please try again.");
      }
    },
    onSuccess: () => rememberPushChoice(userId),
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });

  return { registration, pushStatus, device, push };
}

export function InstalledPushPrompt() {
  const { user, ready } = useAuth();
  const pathname = useLocation({ select: (location) => location.pathname });
  if (!ready || !user || pathname === "/auth" || pathname === "/reset-password") return null;
  return <InstalledPushPromptForUser key={user.id} userId={user.id} />;
}

function InstalledPushPromptForUser({ userId }: { userId: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (
      !window.matchMedia?.("(display-mode: standalone)").matches &&
      (navigator as Navigator & { standalone?: boolean }).standalone !== true
    )
      return;
    if (!("Notification" in window) || Notification.permission === "denied") return;

    try {
      if (window.localStorage.getItem(promptKey(userId))) return;
    } catch {
      // Storage can be unavailable even if Web Push is supported.
    }
    setShow(true);
  }, [userId]);

  function finish() {
    rememberPushChoice(userId);
    setShow(false);
  }

  return show && <PushPermissionDialog userId={userId} onClose={finish} />;
}

function PushPermissionDialog({ userId, onClose }: { userId: string; onClose: () => void }) {
  const { device, push } = useDevicePush(userId);
  const open = device.isSuccess && !device.data.enabled;
  if (!open) return null;

  return (
    <Dialog
      open
      onOpenChange={(next) => {
        if (!next && !push.isPending) onClose();
      }}
    >
      <DialogContent className="max-w-sm rounded-lg">
        <DialogTitle>Get OnlyBins notifications?</DialogTitle>
        <DialogDescription>
          Enable push on this device. Choose your optional alerts separately in My OnlyBins under
          Notifications.
        </DialogDescription>
        {push.error && (
          <p role="alert" className="text-sm">
            {push.error instanceof Error
              ? push.error.message
              : "Could not enable notifications. Please try again."}
          </p>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={push.isPending} onClick={onClose}>
            Not now
          </Button>
          <Button
            type="button"
            disabled={push.isPending}
            onClick={() => {
              push.mutate(true, {
                onSuccess: onClose,
                onError: () => {
                  if (Notification.permission === "denied") onClose();
                },
              });
            }}
          >
            Enable notifications
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function CommunicationPreferences({ userId }: { userId: string }) {
  const { isAdmin } = useAuth();
  const client = useQueryClient();
  const { registration, pushStatus, device, push } = useDevicePush(userId);
  const emailKey = ["email-update-preference", userId];
  const email = useQuery({
    queryKey: emailKey,
    queryFn: async () => {
      const { data, error } = await db
        .from("email_update_preferences")
        .select("enabled")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw error;
      return data?.enabled === true;
    },
  });
  const changeEmail = useMutation({
    mutationFn: async (enabled: boolean) => {
      const { error } = await db.rpc("onlybins_set_email_updates", { opt_in: enabled });
      if (error) throw error;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: emailKey }),
  });

  return (
    <Card className="notification-settings min-w-0 px-4 sm:px-6" id="notifications">
      <header className="py-4">
        <h2 className="text-xl font-bold">Notifications</h2>
        <p className="mt-1 text-sm text-muted-foreground">Can we slide into your notifications?</p>
      </header>
      <div className="border-t py-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-semibold">This device</h3>
            <p role="status" className="text-sm text-muted-foreground">
              {pushStatus ||
                (device.isPending
                  ? "Checking connection…"
                  : device.data?.enabled
                    ? "Connected for push alerts"
                    : "Push alerts are off")}
            </p>
          </div>
          {registration && (
            <Button
              type="button"
              variant="outline"
              disabled={!device.isSuccess || push.isPending}
              onClick={() => push.mutate(!device.data?.enabled)}
            >
              {device.data?.enabled ? "Disconnect" : "Connect"}
            </Button>
          )}
        </div>
        {isAdmin && (
          <p className="mt-1 text-xs text-muted-foreground">
            Connected admin devices also get sign-up and moderation alerts.
          </p>
        )}
        {device.isError && (
          <p role="alert" className="text-sm">
            Could not load your push preference.
          </p>
        )}
        {push.error && (
          <p role="alert" className="text-sm">
            {push.error instanceof Error
              ? push.error.message
              : "Could not update push notifications. Please try again."}
          </p>
        )}
      </div>
      <PushChoices
        userId={userId}
        enableDevice={
          registration && device.isSuccess && !device.data.enabled
            ? () => push.mutateAsync(true)
            : undefined
        }
        deviceBusy={push.isPending}
      />
      <details className="notification-group">
        <summary>
          <strong>Email updates</strong>
          <small>{email.isSuccess ? (email.data ? "On" : "Off") : "—"}</small>
        </summary>
        <div className="notification-panel">
          <label className="notification-choice">
            <span>{emailUpdatesLabel}</span>
            <Switch
              checked={email.data === true}
              disabled={!email.isSuccess || changeEmail.isPending}
              onCheckedChange={(checked) => changeEmail.mutate(checked)}
            />
          </label>
          {(email.isError || changeEmail.isError) && (
            <p role="alert" className="text-sm">
              Could not load or save your email preference. Please try again.
            </p>
          )}
          <ConfirmationStatus
            className="text-sm text-muted-foreground"
            message={changeEmail.isSuccess ? "Email preference saved." : ""}
            confirmed={changeEmail.isSuccess}
            confirmationKey={changeEmail.submittedAt}
          />
          <p className="text-sm text-muted-foreground">
            We currently send essential account emails only.
          </p>
        </div>
      </details>
      <Link
        className="block border-t py-3 text-sm underline"
        to="/privacy"
        hash="engagement-privacy"
      >
        Notification privacy
      </Link>
    </Card>
  );
}
