import { useOutletContext } from "react-router-dom";
import { OutletContextType } from "../../../auth/AdminWrapper";
import { useQuery } from "@tanstack/react-query";
import { useContext } from "react";
import SessionContext from "../../../auth/contexts/SessionContext";

export type NameCacheSize = {
  /** names cached by the server process that answered (each API worker has its own cache) */
  cacheSize: number;
  /** names stored in the database; only available with includeDb (server v1.0+) */
  dbSize?: number;
};

export const NAME_CACHE_SIZE_QUERY_KEY = ["nameCacheSize"];

/**
 * GET /api/admin/cache/name. Pass includeDb only on server v1.0+ (`include_db` adds a db read
 * and returns `db-size`); older servers don't know the option.
 */
export const useNameCacheSize = (includeDb: boolean) => {
  const { urlBase }: OutletContextType = useOutletContext();
  const { token } = useContext(SessionContext);
  return useQuery<NameCacheSize, Error>({
    queryKey: [...NAME_CACHE_SIZE_QUERY_KEY, { includeDb }],
    queryFn: async () => {
      const res = await fetch(
        `${urlBase}/api/admin/cache/name${includeDb ? "?include_db=true" : ""}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      if (!res.ok) {
        throw new Error("Failed to fetch name cache size");
      }
      const data = (await res.json())?.data;
      if (!data) {
        throw new Error("Failed to fetch name cache size: no data");
      }
      return {
        cacheSize: data["cache-size"] ?? 0,
        dbSize:
          typeof data["db-size"] === "number" ? data["db-size"] : undefined,
      };
    },
    refetchOnWindowFocus: false,
    refetchInterval: false,
    enabled: !!urlBase && !!token,
  });
};
