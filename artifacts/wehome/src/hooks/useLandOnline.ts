import { useQuery } from "@tanstack/react-query";
import { apiFetchProperties } from "@/lib/wehome-api";
import { LAND_TYPES } from "@/lib/land";

/** Is at least one plot online? Asked once (one listing is enough), kept for ten minutes. An error or a wait counts as "no": the menu never shows a link it cannot stand behind. */
export function useLandOnline(): boolean {
  const { data } = useQuery({
    queryKey: ["land-online"],
    queryFn: async () => (await apiFetchProperties({ types: [...LAND_TYPES], transaction: "Vente", limit: 1 })).length > 0,
    staleTime: 10 * 60 * 1000,
    retry: false,
  });
  return data === true;
}
