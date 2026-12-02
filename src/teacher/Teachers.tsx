import { lazy, Suspense } from "react";
import { Alert, AlertTitle, Box, Skeleton } from "@mui/material";
import TeacherContainer from "./TeacherContainer";
import useServerVersionAtLeast from "../auth/useServerVersionAtLeast";

// The table (and the data grid it pulls in) is loaded lazily; this page stays light so
// switching to the tab shows the header straight away, with a skeleton while the table loads.
const TeachersTable = lazy(() => import("./components/TeachersTable"));

const TeachersTableSkeleton = () => (
  <Box sx={{ paddingRight: "10px" }}>
    <Skeleton variant="rectangular" height={36} sx={{ marginBottom: 0.5 }} />
    {Array.from({ length: 6 }, (_, i) => (
      <Skeleton key={i} variant="text" height={34} />
    ))}
  </Box>
);

const Teachers = () => {
  const supported = useServerVersionAtLeast(1.0);

  return (
    <TeacherContainer>
      {supported ? (
        <Suspense fallback={<TeachersTableSkeleton />}>
          <TeachersTable />
        </Suspense>
      ) : (
        <Box sx={{ paddingRight: "10px", marginTop: 2 }}>
          <Alert severity="info">
            <AlertTitle>Managing teachers is a server v1.0 feature</AlertTitle>
            This server is on an older version or a custom server installation,
            so teachers are configured on the server itself. Consider upgrading
            the server to manage teachers from the website.
          </Alert>
        </Box>
      )}
    </TeacherContainer>
  );
};

export default Teachers;
