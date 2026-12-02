import { useContext, useState } from "react";
import TeacherContainer from "./TeacherContainer";

import { Button, Divider, Paper, Tooltip } from "@mui/material";
import { Stack } from "@mui/system";
import DeleteDialog from "../components/dialogs/DeleteDialog";
import NotificationsContext from "../components/NotificationsContext";

import ServerVersionContext from "../auth/contexts/ServerVersionContext";
import RedeployControls from "./components/RedeployControls";
import ServerRestartControls from "./components/ServerRestartControls";
import { useNameCacheSize } from "./hooks/api/useNameCacheSize";
import { useNameCacheInvalidate } from "./hooks/api/useNameCacheInvalidate";
import { useNameCacheDelete } from "./hooks/api/useNameCacheDelete";
import useRestartWsServer from "./hooks/api/useRestartWsServer";

// show at least one decimal (1 -> "1.0") without rounding away finer versions (1.25)
const formatVersion = (v: number) =>
  Number.isInteger(v) ? v.toFixed(1) : String(v);

const formatCount = (n: number | undefined) =>
  n === undefined ? "an unknown number of" : n.toString();

const Tools = () => {
  const notificationContext = useContext(NotificationsContext);
  const serverVersion = useContext(ServerVersionContext);
  // v1.0+: stored name count, names loaded at startup, API/all restarts, redeploys
  const isV1 = serverVersion >= 1.0;

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const { data: nameCounts } = useNameCacheSize(isV1);
  const { mutate: invalidate, isPending: isRefreshing } =
    useNameCacheInvalidate({
      onSuccess: () => {
        notificationContext.addMessage("Name cache refreshed", "success");
      },
      onError: (error: Error) => {
        notificationContext.addMessage(error.message, "error");
      },
    });
  const { mutate: deleteNames } = useNameCacheDelete({
    onSuccess: () => {
      notificationContext.addMessage(
        "Names deleted. Other server processes keep their cached names until restarted.",
        "success"
      );
    },
    onError: (error: Error) => {
      notificationContext.addMessage(error.message, "error");
    },
  });
  const { mutate: restartWsServer, isPending: isRestartingWs } =
    useRestartWsServer({
      onSuccess: () => {
        notificationContext.addMessage("WebSocket server restarted", "success");
      },
      onError: (error: Error) => {
        notificationContext.addMessage(error.message, "error");
      },
    });

  return (
    <TeacherContainer>
      <div
        style={{ overflow: "auto", paddingLeft: "10px", paddingRight: "10px" }}
      >
        <Paper elevation={4} sx={{ padding: 1, marginTop: 2 }}>
          <h2 style={{ margin: 0 }}>Versions</h2>
          <p style={{ marginBottom: 0 }}>
            Frontend: <b>v{__APP_VERSION__}</b>
          </p>
          <p style={{ marginTop: 0 }}>
            Server: <b>v{formatVersion(serverVersion)}</b>
          </p>
          {!isV1 && (
            <p>
              This is either an older PythonSponge server (v0.x) or a custom
              server installation. Redeploying, restarting the API server and
              counting stored student names need server v1.0 or newer; update
              the server manually to enable them.
            </p>
          )}
          <RedeployControls />
        </Paper>

        <Paper elevation={4} sx={{ padding: 1, marginTop: 2 }}>
          <h2 style={{ margin: 0 }}>Servers</h2>
          <p style={{ marginBottom: isV1 ? 0 : undefined }}>
            The <b>WebSocket server</b> talks to students' browsers and caches
            book files. If students see an outdated version of a book, restart
            it.
          </p>
          {isV1 && (
            <p style={{ marginTop: 0 }}>
              The <b>API server</b> handles logins, results and this portal. It
              loads the teacher list and student names when it starts, so
              restart it to apply teacher changes. Restarts disconnect everyone
              for a few seconds.
            </p>
          )}
          <Divider />
          <Stack spacing={2} direction={"row"} sx={{ marginTop: 1 }}>
            <Button
              variant="contained"
              disabled={isRestartingWs}
              onClick={() => restartWsServer()}
            >
              {isRestartingWs ? "Restarting..." : "Restart WebSocket server"}
            </Button>
            <ServerRestartControls />
          </Stack>
        </Paper>

        <Paper elevation={4} sx={{ padding: 1, marginTop: 2 }}>
          <h2 style={{ margin: 0 }}>Student names</h2>
          <p>
            Results are stored using user IDs, and the server looks up names
            from the people who have signed in.
            {isV1 && (
              <>
                {" "}
                It has <b>{formatCount(nameCounts?.dbSize)}</b> names stored.
              </>
            )}
          </p>
          <p>
            Each server process keeps its own cache of names. The one that
            answered just now has <b>{formatCount(nameCounts?.cacheSize)}</b>{" "}
            cached, so this number can change between page loads.{" "}
            {isV1
              ? "Caches are loaded when the server starts and updated as people sign in."
              : "After a server restart, a cache may be empty until it is refreshed."}
          </p>
          <Divider />
          <Stack spacing={2} direction={"row"} sx={{ marginTop: 1 }}>
            <Tooltip
              title={`Missing a name on your dashboard? This reloads names from the database into one server process. No risk.${
                isV1 ? " To refresh every process, restart the API server." : ""
              }`}
            >
              <span>
                <Button
                  variant="contained"
                  disabled={isRefreshing}
                  onClick={() => invalidate()}
                >
                  {isRefreshing ? "Refreshing..." : "Refresh cache"}
                </Button>
              </span>
            </Tooltip>
            <Button
              variant="contained"
              color="error"
              onClick={() => setDeleteDialogOpen(true)}
            >
              Delete all names
            </Button>
          </Stack>
        </Paper>

        <Paper elevation={4} sx={{ padding: 1, marginTop: 2, marginBottom: 2 }}>
          <h2 style={{ margin: 0 }}>Local preview</h2>
          <p>
            Open a book from your computer to preview it, without uploading it
            to the server.
          </p>
          <Button
            variant="contained"
            href="/upload"
            target="_blank"
            rel="noopener noreferrer"
          >
            Open local preview
          </Button>
        </Paper>
        <DeleteDialog
          open={deleteDialogOpen}
          onClose={() => {
            setDeleteDialogOpen(false);
          }}
          onDelete={() => {
            deleteNames();
            setDeleteDialogOpen(false);
          }}
          title="Delete names from server"
          message={`Are you sure you want to delete all email->name mappings from the server? This operation is irreversible; you will need to wait for students to sign in to PythonSponge again to rebuild the list. Other server processes keep their cached names until they are restarted.`}
        />
      </div>
    </TeacherContainer>
  );
};

export default Tools;
