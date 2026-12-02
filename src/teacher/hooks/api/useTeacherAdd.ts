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

type Vars = { email: string };

/** POST /api/admin/teachers (server v1.0+). Takes effect after a server restart. */
export const useTeacherAdd = (
  options: UseMutationOptions<void, Error, Vars>
) => {
  const queryClient = useQueryClient();
  const { urlBase }: OutletContextType = useOutletContext();
  const { token } = useContext(SessionContext);
  return useMutation<void, Error, Vars>({
    mutationFn: async ({ email }) => {
      const resp = await fetch(`${urlBase}/api/admin/teachers`, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        method: "POST",
        body: JSON.stringify({ email }),
      });
      if (!resp.ok) {
        throw new Error(await readErrorDetail(resp, "Failed to add teacher"));
      }
    },
    ...options,
    onSettled: (...args) => {
      queryClient.invalidateQueries({ queryKey: TEACHERS_QUERY_KEY });
      options.onSettled?.(...args);
    },
  });
};
