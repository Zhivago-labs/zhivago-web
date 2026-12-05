"use client";

import { useEffect, useState, type ComponentProps } from "react";
import type { Listing } from "@zhivago/shared";
import type { CatalogSearchResult } from "@/lib/catalog";
import { ListingsExplorer } from "./ListingsExplorer";

type Result = { listings: Listing[]; loadError: boolean; search?: Omit<CatalogSearchResult, "listings"> | null };
type Props = Omit<ComponentProps<typeof ListingsExplorer>, "listings" | "loadError" | "loading" | "server"> & {
  result: Promise<Result>;
};

const EMPTY_SEARCH: Omit<CatalogSearchResult, "listings"> = { total: 0, page: 1, pageSize: 24, totalPages: 1, modality: null, priceUnit: null, stay: null, ignored: [] };

// The server still fetches the data. Keep the interactive search mounted while
// its result streams in, including filters changed during a slow request.
export function StreamingListingsExplorer({ result, ...props }: Props) {
  const [resolved, setResolved] = useState<{ source: Promise<Result>; data: Result } | null>(null);
  useEffect(() => {
    let active = true;
    result.then((data) => {
      if (active) setResolved({ source: result, data });
    }, () => {
      if (active) setResolved({ source: result, data: { listings: [], loadError: true } });
    });
    return () => { active = false; };
  }, [result]);

  return (
    <div aria-busy={resolved?.source !== result}>
      <ListingsExplorer {...props} listings={resolved?.data.listings ?? []}
        server={resolved?.data.search ?? (props.regions ? EMPTY_SEARCH : null)}
        loadError={resolved?.data.loadError ?? false} loading={resolved?.source !== result} />
    </div>
  );
}
