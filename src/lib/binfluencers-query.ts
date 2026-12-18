import { queryOptions } from "@tanstack/react-query";
import type { BinboardPeriod } from "./binboard";
import type { BinfluencersSort } from "./binfluencers";
import { getBinfluencers } from "./binfluencers.functions";

export const binfluencersQueryOptions = (period: BinboardPeriod, sort: BinfluencersSort) =>
  queryOptions({
    queryKey: ["binfluencers", period, sort],
    queryFn: () => getBinfluencers({ data: { period, sort } }),
    staleTime: 30_000,
  });
