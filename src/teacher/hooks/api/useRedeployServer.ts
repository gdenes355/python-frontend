import { useContext } from "react";
import SessionContext from "../../../auth/contexts/SessionContext";
import { useMutation, UseMutationOptions } from "@tanstack/react-query";
import { OutletContextType } from "../../../auth/AdminWrapper";
import { useOutletContext } from "react-router-dom";
import { readErrorDetail } from "./readErrorDetail";

/** POST /api/admin/redeploy-server (server v1.0+). Returns as soon as the redeploy has started. */
const useRedeployServer = (options: UseMutationOptions<void, Error>) => {
  const { urlBase }: OutletContextType = useOutletContext();
  const { token } = useContext(SessionContext);
  return useMutation<void, Error>({
    mutationFn: async () => {
      const res = await fetch(`${urlBase}/api/admin/redeploy-server`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        method: "POST",
      });
      if (!res.ok) {
        throw new Error(
          await readErrorDetail(res, "Failed to start server redeploy")
        );
      }
    },
    ...options,
  });
};

export default useRedeployServer;
