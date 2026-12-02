import { useQuery } from "@tanstack/react-query";
import SessionContext from "../../../auth/contexts/SessionContext";
import { OutletContextType } from "../../../auth/AdminWrapper";
import { useOutletContext } from "react-router-dom";
import { useContext } from "react";
import { MarkingVersionModel } from "../../Models";

export const markingHistoryQueryKey = (student: string, challenge: string) => [
  "markingHistory",
  student,
  challenge,
];

/**
 * GET /api/admin/students/{student}/challenges/{challenge}/markings (server v1.0+): the marking audit log,
 * oldest first. Costs a database read, so only fetch it on demand (`enabled`) and keep it cached.
 */
export const useMarkingHistory = (
  student: string,
  challenge: string,
  enabled: boolean
) => {
  const { urlBase }: OutletContextType = useOutletContext();
  const { token } = useContext(SessionContext);
  return useQuery<MarkingVersionModel[], Error>({
    queryKey: markingHistoryQueryKey(student, challenge),
    queryFn: async () => {
      const resp = await fetch(
        `${urlBase}/api/admin/students/${encodeURIComponent(
          student
        )}/challenges/${encodeURIComponent(challenge)}/markings`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      if (!resp.ok) {
        throw new Error(
          `Failed to fetch marking history: ${resp.status} ${resp.statusText}`
        );
      }
      return ((await resp.json()).versions ?? []) as MarkingVersionModel[];
    },
    enabled: enabled && !!urlBase && !!token && !!student && !!challenge,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
};
