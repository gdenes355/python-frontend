import { useContext } from "react";
import SessionContext from "../../../auth/contexts/SessionContext";
import { useMutation, UseMutationOptions } from "@tanstack/react-query";
import { OutletContextType } from "../../../auth/AdminWrapper";
import { useOutletContext } from "react-router-dom";
import { readErrorDetail } from "./readErrorDetail";

/** POST /api/admin/redeploy-frontend (server v1.0+). Resolves once the new release is in place. */
const useRedeployFrontend = (options: UseMutationOptions<void, Error>) => {
  const { urlBase }: OutletContextType = useOutletContext();
  const { token } = useContext(SessionContext);
  return useMutation<void, Error>({
    mutationFn: async () => {
      const res = await fetch(`${urlBase}/api/admin/redeploy-frontend`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        method: "POST",
      });
      if (!res.ok) {
        throw new Error(
          await readErrorDetail(res, "Failed to redeploy the frontend")
        );
      }
    },
    ...options,
  });
};

export default useRedeployFrontend;
