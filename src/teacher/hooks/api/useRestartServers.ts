import {
  useMutation,
  UseMutationOptions,
  useQueryClient,
} from "@tanstack/react-query";
import SessionContext from "../../../auth/contexts/SessionContext";
import { OutletContextType } from "../../../auth/AdminWrapper";
import { useOutletContext } from "react-router-dom";
import { useContext } from "react";
import { readErrorDetail } from "./readErrorDetail";
import { TEACHERS_QUERY_KEY } from "./useTeachers";
import { NAME_CACHE_SIZE_QUERY_KEY } from "./useNameCacheSize";

const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms));

/**
 * - `api`: POST /api/admin/restart-api (server v1.0+)
 * - `all`: POST /api/admin/restart-all (server v1.0+): the ws server, then the API server
 *
 * The API restarts just after responding, so this waits until the API answers again before
 * resolving, then refreshes the data that a restart changes (teachers, name caches).
 */
const useRestartServers = (
  target: "api" | "all",
  options: UseMutationOptions<void, Error>
) => {
  const queryClient = useQueryClient();
  const { urlBase }: OutletContextType = useOutletContext();
  const { token } = useContext(SessionContext);
  return useMutation<void, Error>({
    mutationFn: async () => {
      const headers = { Authorization: `Bearer ${token}` };
      const res = await fetch(`${urlBase}/api/admin/restart-${target}`, {
        headers,
        method: "POST",
      });
      if (!res.ok) {
        throw new Error(
          await readErrorDetail(res, "Failed to restart the server")
        );
      }
      // give the API time to go down, then wait for it to come back (up to ~30s)
      await sleep(3000);
      for (let attempt = 0; attempt < 15; attempt++) {
        try {
          const ping = await fetch(`${urlBase}/api/admin/token-test/`, {
            headers,
          });
          if (ping.ok) return;
        } catch {
          // still restarting
        }
        await sleep(2000);
      }
      throw new Error(
        "The server was restarted, but the API has not come back yet. Reload the page in a minute."
      );
    },
    ...options,
    onSettled: (...args) => {
      queryClient.invalidateQueries({ queryKey: TEACHERS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: NAME_CACHE_SIZE_QUERY_KEY });
      options.onSettled?.(...args);
    },
  });
};

export default useRestartServers;
