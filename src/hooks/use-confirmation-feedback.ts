import { useState } from "react";

export function useConfirmationFeedback() {
  const [feedback, setFeedback] = useState({ message: "", confirmed: false, confirmationKey: 0 });
  return {
    feedback,
    confirm(message: string) {
      setFeedback((previous) => ({
        message,
        confirmed: true,
        confirmationKey: previous.confirmationKey + 1,
      }));
    },
    report(message: string) {
      setFeedback((previous) => ({ ...previous, message, confirmed: false }));
    },
  };
}
