import { useContext, useMemo, useState } from "react";
import { DataGrid, GridColDef } from "@mui/x-data-grid";
import {
  Alert,
  Box,
  Button,
  Chip,
  Fab,
  IconButton,
  Stack,
  Tooltip,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import NotificationsContext from "../../components/NotificationsContext";
import DeleteDialog from "../../components/dialogs/DeleteDialog";
import AddTeacherDialog from "./dialogs/AddTeacherDialog";
import { TeacherInfo, useTeachers } from "../hooks/api/useTeachers";
import { useTeacherAdd } from "../hooks/api/useTeacherAdd";
import { useTeacherRemove } from "../hooks/api/useTeacherRemove";
import useRestartServers from "../hooks/api/useRestartServers";

const RESTART_WARNING =
  "Restart the servers for this change to take effect (see the banner above the list).";

const relativeTimeFormat = new Intl.RelativeTimeFormat(undefined, {
  numeric: "auto",
});
const RELATIVE_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 24 * 3600],
  ["month", 30 * 24 * 3600],
  ["week", 7 * 24 * 3600],
  ["day", 24 * 3600],
  ["hour", 3600],
  ["minute", 60],
];
/** e.g. "3 months ago" */
const formatRelative = (date: Date) => {
  const seconds = (date.getTime() - Date.now()) / 1000;
  for (const [unit, unitSeconds] of RELATIVE_UNITS) {
    if (Math.abs(seconds) >= unitSeconds) {
      return relativeTimeFormat.format(Math.round(seconds / unitSeconds), unit);
    }
  }
  return "just now";
};

/** Why a teacher can't be removed from the UI, or undefined if they can */
const getRemoveBlocker = (teacher: TeacherInfo, liveTeacherCount: number) => {
  if (!teacher.sources.includes("db")) {
    return teacher.sources.includes("env")
      ? "Comes from TEACHER_LIST in the server's install config; remove them there and rerun the install"
      : "Already removed; restart the servers to apply";
  }
  if (liveTeacherCount <= 1) return "Can't remove the last teacher";
  return undefined;
};

const StatusChip = ({ teacher }: { teacher: TeacherInfo }) => {
  if (teacher.sources.length === 0) {
    return (
      <Tooltip title="Removed, but still a teacher until the servers are restarted">
        <Chip
          size="small"
          color="error"
          variant="outlined"
          label="Removed, restart pending"
        />
      </Tooltip>
    );
  }
  if (!teacher.active) {
    return (
      <Tooltip title="Added, but not a teacher until the servers are restarted">
        <Chip
          size="small"
          color="warning"
          variant="outlined"
          label="Added, restart pending"
        />
      </Tooltip>
    );
  }
  return (
    <Chip size="small" color="success" variant="outlined" label="Active" />
  );
};

const TeachersTable = () => {
  const notificationContext = useContext(NotificationsContext);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [teacherToRemove, setTeacherToRemove] = useState<
    TeacherInfo | undefined
  >(undefined);

  const { data, isLoading, error } = useTeachers();
  const teachers = useMemo(() => data?.teachers ?? [], [data]);

  const onError = (error: Error) =>
    notificationContext.addMessage(error.message, "error");

  const { mutate: addTeacher } = useTeacherAdd({
    onSuccess: (_, { email }) => {
      setIsAddDialogOpen(false);
      notificationContext.addMessage(
        `${email} added. ${RESTART_WARNING}`,
        "warning"
      );
    },
    onError,
  });
  const { mutate: removeTeacher } = useTeacherRemove({
    onSuccess: (_, { email }) =>
      notificationContext.addMessage(
        `${email} removed. ${RESTART_WARNING}`,
        "warning"
      ),
    onError,
  });
  const { mutate: restartAll, isPending: isRestarting } = useRestartServers(
    "all",
    {
      onSuccess: () =>
        notificationContext.addMessage(
          "Servers restarted; teacher changes now apply",
          "success"
        ),
      onError,
    }
  );

  const existingEmails = useMemo(
    () =>
      new Set(teachers.filter((t) => t.sources.length > 0).map((t) => t.email)),
    [teachers]
  );

  const columns: GridColDef<TeacherInfo>[] = [
    { field: "email", headerName: "Email", flex: 2, minWidth: 220 },
    {
      field: "status",
      headerName: "Status",
      width: 200,
      sortable: false,
      renderCell: (params) => <StatusChip teacher={params.row} />,
    },
    {
      field: "sources",
      headerName: "Source",
      width: 200,
      sortable: false,
      renderCell: (params) => (
        <Stack
          direction="row"
          spacing={0.5}
          sx={{ height: "100%", alignItems: "center" }}
        >
          {params.row.sources.includes("env") && (
            <Tooltip title="TEACHER_LIST in the server's install config">
              <Chip size="small" label="Install config" />
            </Tooltip>
          )}
          {params.row.sources.includes("db") && (
            <Tooltip title="Added from this page">
              <Chip size="small" label="Teacher portal" />
            </Tooltip>
          )}
        </Stack>
      ),
    },
    {
      field: "added_by",
      headerName: "Added by",
      flex: 1,
      minWidth: 180,
      valueGetter: (value: string | null) => value ?? "",
      renderCell: (params) => params.row.added_by ?? "–",
    },
    {
      field: "added_at",
      headerName: "Teacher since",
      width: 160,
      type: "dateTime",
      valueGetter: (value: string | null) => (value ? new Date(value) : null),
      renderCell: (params) =>
        params.value ? (
          <Tooltip title={(params.value as Date).toLocaleString()}>
            <span>{formatRelative(params.value as Date)}</span>
          </Tooltip>
        ) : (
          "–"
        ),
    },
    {
      field: "actions",
      headerName: "",
      width: 60,
      sortable: false,
      filterable: false,
      disableColumnMenu: true,
      renderCell: (params) => {
        const blocker = getRemoveBlocker(params.row, existingEmails.size);
        return (
          <Tooltip title={blocker ?? "Remove teacher"}>
            <span>
              <IconButton
                size="small"
                disabled={!!blocker}
                onClick={() => setTeacherToRemove(params.row)}
                aria-label={`Remove ${params.row.email}`}
              >
                <DeleteIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
        );
      },
    },
  ];

  return (
    <Box
      sx={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}
    >
      {error && (
        <Alert severity="error" sx={{ marginBottom: 1 }}>
          {error.message}
        </Alert>
      )}
      {(data?.restart_required || isRestarting) && (
        <Alert
          severity="warning"
          sx={{ marginBottom: 1 }}
          action={
            <Button
              color="inherit"
              size="small"
              disabled={isRestarting}
              onClick={() => restartAll()}
            >
              {isRestarting ? "Restarting..." : "Restart servers"}
            </Button>
          }
        >
          {isRestarting
            ? "Restarting the servers. Students may be disconnected for a few seconds."
            : "Teacher changes are waiting for a server restart. Restarting briefly disconnects everyone, so you may want to do it outside lessons."}
        </Alert>
      )}
      <DataGrid
        rows={teachers}
        getRowId={(row) => row.email}
        columns={columns}
        density="compact"
        initialState={{
          pagination: { paginationModel: { pageSize: 15 } },
        }}
        pageSizeOptions={[5, 15, 50, 100]}
        loading={isLoading}
        slotProps={{
          loadingOverlay: { variant: "skeleton", noRowsVariant: "skeleton" },
        }}
        disableRowSelectionOnClick
      />
      <AddTeacherDialog
        open={isAddDialogOpen}
        existingEmails={existingEmails}
        onInputEntered={(email) => addTeacher({ email })}
        onClose={() => setIsAddDialogOpen(false)}
      />
      <DeleteDialog
        open={teacherToRemove !== undefined}
        onClose={() => setTeacherToRemove(undefined)}
        onDelete={() => {
          if (teacherToRemove) removeTeacher({ email: teacherToRemove.email });
          setTeacherToRemove(undefined);
        }}
        title="Remove teacher"
        confirmLabel="Remove"
        message={
          teacherToRemove?.sources.includes("env")
            ? `${teacherToRemove.email} is also in the server's install config (TEACHER_LIST), so they will remain a teacher. Remove the copy added from this page anyway?`
            : `Remove ${teacherToRemove?.email} as a teacher? They keep access until the servers are restarted.`
        }
      />
      <Box
        sx={{
          top: "auto",
          left: "auto",
          position: "absolute",
          right: "6px",
          bottom: "64px",
        }}
      >
        <Tooltip title="Add teacher">
          <Fab
            size="small"
            color="primary"
            onClick={() => setIsAddDialogOpen(true)}
          >
            <AddIcon />
          </Fab>
        </Tooltip>
      </Box>
    </Box>
  );
};

export default TeachersTable;
