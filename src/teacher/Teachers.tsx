import { Alert, AlertTitle, Box } from "@mui/material";
import TeacherContainer from "./TeacherContainer";
import TeachersTable from "./components/TeachersTable";
import useServerVersionAtLeast from "../auth/useServerVersionAtLeast";

// Lazy-loaded from App.tsx like the other teacher tabs; the table shows skeleton rows while the
// teacher list loads.
const Teachers = () => {
  const supported = useServerVersionAtLeast(1.0);

  return (
    <TeacherContainer>
      {supported ? (
        <TeachersTable />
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
