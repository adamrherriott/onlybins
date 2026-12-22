// Retry only a definite schema rejection. A connection failure can follow a commit.
export function missingDimensions(error: { code: string; message: string } | null) {
  return (
    !!error &&
    (error.code === "42703" || error.code === "PGRST204") &&
    /\bimage_(width|height)\b/i.test(error.message)
  );
}
