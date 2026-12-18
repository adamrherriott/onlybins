import { queryOptions } from "@tanstack/react-query";
import { getBinboard } from "./binboard.functions";
import type { BinboardPeriod } from "./binboard";

export const binboardQueryOptions = (period: BinboardPeriod) =>
  queryOptions({
    queryKey: ["binboard", period],
    queryFn: () => getBinboard({ data: { period } }),
    staleTime: 30_000,
  });
