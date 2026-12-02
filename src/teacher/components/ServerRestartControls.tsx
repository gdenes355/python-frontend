import { useContext, useState } from "react";
import { Button, Tooltip } from "@mui/material";
import DeleteDialog from "../../components/dialogs/DeleteDialog";
import NotificationsContext from "../../components/NotificationsContext";
import withVersionCheck from "../../auth/withVersionCheck";
import useRestartServers from "../hooks/api/useRestartServers";

type RestartTarget = "api" | "all";

const CONFIRM: Record<RestartTarget, { title: string; message: string }> = {
  api: {
    title: "Restart API server",
    message:
      "The API server handles logins, saving results and this portal. Restarting it reloads the teacher list and student names. Everyone loses access for a few seconds, so consider doing this outside lessons.",
  },
  all: {
    title: "Restart all servers",
    message:
      "Restarts the WebSocket server, then the API server. Use this to apply teacher changes or after server problems. Everyone is disconnected for a few seconds, so consider doing this outside lessons.",
  },
};

/** "Restart API server" and "Restart all servers" buttons (server v1.0+). Rendered inside a button row. */
const ServerRestartControlsImpl = () => {
  const notificationContext = useContext(NotificationsContext);
  const [confirming, setConfirming] = useState<RestartTarget | undefined>(
    undefined
  );

  const onError = (error: Error) =>
    notificationContext.addMessage(error.message, "error");
  const { mutate: restartApi, isPending: apiPending } = useRestartServers(
    "api",
    {
      onSuccess: () =>
        notificationContext.addMessage("API server restarted", "success"),
      onError,
    }
  );
  const { mutate: restartAll, isPending: allPending } = useRestartServers(
    "all",
    {
      onSuccess: () =>
        notificationContext.addMessage("All servers restarted", "success"),
      onError,
    }
  );
  const busy = apiPending || allPending;

  return (
    <>
      <Tooltip title="Reloads teachers and student names; a few seconds of outage">
        <span>
          <Button
            variant="contained"
            disabled={busy}
            onClick={() => setConfirming("api")}
          >
            {apiPending ? "Restarting..." : "Restart API server"}
          </Button>
        </span>
      </Tooltip>
      <Tooltip title="WebSocket server, then API server; a few seconds of outage">
        <span>
          <Button
            variant="contained"
            color="warning"
            disabled={busy}
            onClick={() => setConfirming("all")}
          >
            {allPending ? "Restarting..." : "Restart all servers"}
          </Button>
        </span>
      </Tooltip>
      <DeleteDialog
        open={confirming !== undefined}
        onClose={() => setConfirming(undefined)}
        onDelete={() => {
          if (confirming === "api") restartApi();
          else if (confirming === "all") restartAll();
          setConfirming(undefined);
        }}
        title={confirming ? CONFIRM[confirming].title : ""}
        message={confirming ? CONFIRM[confirming].message : ""}
        confirmLabel="Restart"
      />
    </>
  );
};

const ServerRestartControls = withVersionCheck(1.0, ServerRestartControlsImpl);

export default ServerRestartControls;
