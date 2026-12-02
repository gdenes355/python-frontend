import { useContext, useMemo } from "react";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Skeleton,
  Stack,
  Typography,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { PrismLight as SyntaxHighlighter } from "react-syntax-highlighter";
import {
  vs,
  vscDarkPlus,
} from "react-syntax-highlighter/dist/esm/styles/prism";
import VsThemeContext from "../../../themes/VsThemeContext";
import { useMarkingHistory } from "../../hooks/api/useMarkingHistory";
import {
  formatMarkedBy,
  formatMarkingDate,
  formatMarks,
} from "../../../utils/marking";

type MarkingHistoryDialogProps = {
  open: boolean;
  student: string;
  /** display name of the student */
  studentName: string;
  challenge: string;
  challengeTitle?: string;
  /** the challenge's current maximum marks, from the book */
  marksMax?: number;
  onClose: () => void;
};

/** The marking audit log of one student for one challenge (server v1.0+). Fetched only while open. */
const MarkingHistoryDialog = (props: MarkingHistoryDialogProps) => {
  const themeContext = useContext(VsThemeContext);
  const { data, isLoading, error } = useMarkingHistory(
    props.student,
    props.challenge,
    props.open
  );
  // newest first
  const versions = useMemo(
    () => (data ? data.map((v, i) => ({ ...v, index: i })).reverse() : []),
    [data]
  );

  return (
    <Dialog open={props.open} onClose={props.onClose} fullWidth maxWidth="md">
      <DialogTitle>
        Marking history: {props.studentName}
        {props.challengeTitle ? `, ${props.challengeTitle}` : ""}
      </DialogTitle>
      <DialogContent dividers>
        {isLoading ? (
          <>
            <Skeleton height={48} />
            <Skeleton height={48} />
          </>
        ) : error ? (
          <Alert severity="error">{error.message}</Alert>
        ) : versions.length === 0 ? (
          <Typography color="text.secondary">
            No marking history yet. Markings saved on server v1.0 or newer are
            recorded here.
          </Typography>
        ) : (
          versions.map((v, i) => {
            const codeDate = formatMarkingDate(v.code_date);
            return (
              <Accordion key={v.index} defaultExpanded={i === 0} disableGutters>
                <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                  <Stack
                    direction="row"
                    spacing={1}
                    sx={{ alignItems: "center", flexWrap: "wrap" }}
                  >
                    <Chip
                      size="small"
                      color="primary"
                      label={formatMarks(v.marks, props.marksMax)}
                    />
                    <span>{formatMarkedBy(v.marked_by, v.marked_date)}</span>
                    {i === 0 && <Chip size="small" label="Latest" />}
                    {v.index === 0 && versions.length > 1 && (
                      <Chip size="small" variant="outlined" label="First" />
                    )}
                  </Stack>
                </AccordionSummary>
                <AccordionDetails sx={{ paddingTop: 0 }}>
                  {v.comment ? (
                    <Box sx={{ marginBottom: 1 }}>
                      {v.comment.split("\n").map((line, idx) => (
                        <span key={idx}>
                          {line}
                          <br />
                        </span>
                      ))}
                    </Box>
                  ) : null}
                  <Typography variant="caption" color="text.secondary">
                    {v.code === null
                      ? "No submission when marked"
                      : `Marked code${
                          codeDate ? `, submitted ${codeDate}` : ""
                        }`}
                  </Typography>
                  {v.code ? (
                    <SyntaxHighlighter
                      children={v.code}
                      language="py"
                      customStyle={{ fontSize: "1.0em", marginTop: 4 }}
                      style={
                        themeContext.theme === "vs-dark" ? vscDarkPlus : vs
                      }
                    />
                  ) : null}
                </AccordionDetails>
              </Accordion>
            );
          })
        )}
      </DialogContent>
      <DialogActions sx={{ justifyContent: "space-between" }}>
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ paddingLeft: 1 }}
        >
          The first marking and the 4 most recent are kept.
        </Typography>
        <Button onClick={props.onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
};

export default MarkingHistoryDialog;
