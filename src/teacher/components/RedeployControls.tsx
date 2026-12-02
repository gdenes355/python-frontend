import { useContext, useState } from "react";
import { Button, Stack, Tooltip } from "@mui/material";
import DeleteDialog from "../../components/dialogs/DeleteDialog";
import NotificationsContext from "../../components/NotificationsContext";
import withVersionCheck from "../../auth/withVersionCheck";
import useRedeployServer from "../hooks/api/useRedeployServer";
import useRedeployFrontend from "../hooks/api/useRedeployFrontend";

type RedeployTarget = "server" | "frontend";

const CONFIRM_MESSAGES: Record<RedeployTarget, string> = {
  server:
    "This pulls the latest server code, installs requirements and restarts the server. Expect a short outage for everyone (students included). Once it is back, log in again to pick up the new server version.",
  frontend:
    "This downloads the latest PythonSponge frontend release and swaps it in. Users will get it the next time they load the page.",
};

const RedeployControlsImpl = () => {
  const notificationContext = useContext(NotificationsContext);
  const [confirming, setConfirming] = useState<RedeployTarget | undefined>(
    undefined
  );
  const [frontendRedeployed, setFrontendRedeployed] = useState(false);

  const onError = (error: Error) =>
    notificationContext.addMessage(error.message, "error");

  const { mutate: redeployServer, isPending: serverPending } =
    useRedeployServer({
      onSuccess: () =>
        notificationContext.addMessage(
          "Server redeploy started. Expect a short outage; log in again afterwards.",
          "success"
        ),
      onError,
    });
  const { mutate: redeployFrontend, isPending: frontendPending } =
    useRedeployFrontend({
      onSuccess: () => {
        setFrontendRedeployed(true);
        notificationContext.addMessage(
          "Frontend redeployed. Reload the page to use it.",
          "success"
        );
      },
      onError,
    });

  return (
    <>
      <Stack spacing={2} direction={"row"} sx={{ marginTop: 1 }}>
        <Tooltip title="Pull the latest server code and restart the server">
          <span>
            <Button
              variant="contained"
              color="warning"
              disabled={serverPending}
              onClick={() => setConfirming("server")}
            >
              {serverPending ? "Starting redeploy..." : "Redeploy server"}
            </Button>
          </span>
        </Tooltip>
        <Tooltip title="Install the latest frontend release">
          <span>
            <Button
              variant="contained"
              color="warning"
              disabled={frontendPending}
              onClick={() => setConfirming("frontend")}
            >
              {frontendPending ? "Redeploying..." : "Redeploy frontend"}
            </Button>
          </span>
        </Tooltip>
        {frontendRedeployed && (
          <Button variant="outlined" onClick={() => window.location.reload()}>
            Reload page
          </Button>
        )}
      </Stack>
      <DeleteDialog
        open={confirming !== undefined}
        onClose={() => setConfirming(undefined)}
        onDelete={() => {
          if (confirming === "server") redeployServer();
          else if (confirming === "frontend") redeployFrontend();
          setConfirming(undefined);
        }}
        title={confirming === "server" ? "Redeploy server" : "Redeploy frontend"}
        message={confirming ? CONFIRM_MESSAGES[confirming] : ""}
        confirmLabel="Redeploy"
      />
    </>
  );
};

/** Redeploy buttons; only rendered on servers that support redeploying from the UI (v1.0+). */
const RedeployControls = withVersionCheck(1.0, RedeployControlsImpl);

export default RedeployControls;
