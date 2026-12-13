import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { mapArea } from "./map-area";

// Use the coarse area already available to the Worker. No client IP is
// forwarded to a location service, and the hint is never a proposed pin.
export const getMapArea = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("Cache-Control", "private, no-store");
  const request = getRequest() as Request & { cf?: { latitude?: unknown; longitude?: unknown } };
  return mapArea(request.cf);
});
