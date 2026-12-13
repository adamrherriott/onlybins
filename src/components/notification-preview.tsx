import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "./ui/button";
import { sendPush } from "@/lib/push.functions";
import { supabase } from "@/integrations/supabase/client";

const examples = [
  ["Love received", "Someone’s got a crush on your bin.", "/my-onlybins"],
  ["Battle opens", "Two bins are fighting for your affection.", "/#battle"],
  ["Own bin competing", "Your bin’s got a date! See who it’s up against.", "/#battle"],
  ["Closing reminder", "Still playing hard to get? Voting closes soon.", "/#battle"],
  ["Battle champion", "Your bin is a Battle Champion. You’ve smashed it.", "/binboard"],
  [
    "New badge",
    "Look at you, you little bin legend. You unlocked Love at First Fight.",
    "/my-onlybins?section=achievements",
  ],
  [
    "Weekly top three",
    "Things are getting serious. Your bin is in the weekly top three.",
    "/binboard",
  ],
  ["Overtaken", "You’ve got competition on the Binfluencer board.", "/binfluencers"],
  ["Bin of the Week", "There’s a new hottie in town. Meet this week’s winning bin.", "/binboard"],
  ["Binfluencer of the Week", "Meet this week’s most desirable Binfluencer.", "/binfluencers"],
  ["Unseen bins", "Fresh bins have arrived. Fancy a swipe?", "/"],
  ["Seven days away", "We thought we had something special…", "/"],
  ["Thirty days away", "Hey stranger. Remember us?", "/"],
  ["Approval", "Your bin has been approved.", "/my-onlybins"],
  [
    "Activity summary",
    "Your catch-up: 8 Discover votes, 1 battle vote and 2 new badges.",
    "/my-onlybins?section=achievements",
  ],
] as const;
export function NotificationPreview() {
  const [index, setIndex] = useState(0);
  const e = examples[index]!;
  const send = useMutation({
    mutationFn: async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) throw Error("Sign in again.");
      await sendPush({
        data: { title: "OnlyBins · Test", body: e[1], path: e[2], audience: "self" },
        headers: { Authorization: "Bearer " + data.session.access_token },
      });
    },
  });
  return (
    <details>
      <summary>Preview and test notification copy</summary>
      <label className="field">
        Trigger
        <select
          value={index}
          onChange={(v) => {
            setIndex(Number(v.target.value));
            send.reset();
          }}
        >
          {examples.map((e, i) => (
            <option key={e[0]} value={i}>
              {e[0]}
            </option>
          ))}
        </select>
      </label>
      <p className="my-2">{e[1]}</p>
      <Button variant="outline" disabled={send.isPending} onClick={() => send.mutate()}>
        Send test to my subscribed devices
      </Button>
      {send.isError && <p role="alert">{send.error.message}</p>}
      {send.isSuccess && <p role="status">Test queued. Check your subscribed devices.</p>}
    </details>
  );
}
