import { useContext, useRef, useState } from "react";
import {
  Box,
  Chip,
  IconButton,
  InputBase,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import AddCommentIcon from "@mui/icons-material/AddComment";
import SaveIcon from "@mui/icons-material/Save";
import CloseIcon from "@mui/icons-material/Close";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import RateReviewIcon from "@mui/icons-material/RateReview";
import HistoryIcon from "@mui/icons-material/History";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import { useQueryClient } from "@tanstack/react-query";
import { useOutletContext } from "react-router-dom";

import { ChallengeResultComplexModel, MarkingVersionModel } from "../Models";
import { OutletContextType } from "../../auth/AdminWrapper";
import SessionContext from "../../auth/contexts/SessionContext";
import NotificationsContext from "../../components/NotificationsContext";
import MarkingHistoryDialog from "./dialogs/MarkingHistoryDialog";
import { markingHistoryQueryKey } from "../hooks/api/useMarkingHistory";
import {
  formatMarkedBy,
  formatMarks,
  parseServerDate,
} from "../../utils/marking";

type MarkingPanelProps = {
  result: ChallengeResultComplexModel;
  book?: string;
  /** the submission currently shown in the card: this is what gets marked */
  shownCode: string;
  shownDate?: Date;
  /** controls shown left-aligned below the code: on the add-comment line when unmarked, otherwise above */
  leading?: React.ReactNode;
};

const latestSubmissionTime = (result: ChallengeResultComplexModel) =>
  Math.max(
    parseServerDate(result["correct-date"])?.getTime() ?? 0,
    parseServerDate(result["wrong-date"])?.getTime() ?? 0
  );

/**
 * Marks + comment for one result (server v1.0+). Older servers keep the plain comment box in ResultCodePane.
 * Everything shown here comes from the results; the audit log is only fetched when the history is opened.
 */
const MarkingPanel = (props: MarkingPanelProps) => {
  const { result } = props;
  const oc: OutletContextType = useOutletContext();
  const sessionContext = useContext(SessionContext);
  const notificationContext = useContext(NotificationsContext);
  const queryClient = useQueryClient();

  const [comment, setComment] = useState(result.comment || "");
  const [marks, setMarks] = useState<number | undefined>(result.marks);
  const [markedBy, setMarkedBy] = useState(result["marked-by"]);
  const [markedDate, setMarkedDate] = useState(result["marked-date"]);
  const isMarked = !!markedDate || marks !== undefined || !!comment;

  const [editing, setEditing] = useState(false);
  // comment being saved; restored into the editor if the save fails, so typed feedback isn't lost
  const [draft, setDraft] = useState<string | undefined>(undefined);
  const [historyOpen, setHistoryOpen] = useState(false);
  const commentRef = useRef<HTMLInputElement | null>(null);
  const [marksInput, setMarksInput] = useState("");
  // optional maximum from the book; marks above it can't be saved
  const marksMax = result.marksMax;
  const marksValid =
    /^\d+$/.test(marksInput) &&
    (marksMax === undefined || parseInt(marksInput, 10) <= marksMax);
  const stepMarks = (delta: number) =>
    setMarksInput((current) => {
      const n = /^\d+$/.test(current) ? parseInt(current, 10) : 0;
      return String(Math.min(marksMax ?? Infinity, Math.max(0, n + delta)));
    });

  const startEditing = () => {
    // default for a first marking: full marks (or 1) for a correct result, 0 otherwise
    setMarksInput(
      String(marks ?? (result.correct === true ? (marksMax ?? 1) : 0))
    );
    setDraft(undefined);
    setEditing(true);
  };

  // resubmitted after being marked: the shown code may not be what was marked.
  // Not memoised: live submissions update `result` in place (see ThisYear's teacher-update handler).
  const resubmittedSinceMarking =
    !!markedDate &&
    latestSubmissionTime(result) >
      (parseServerDate(markedDate)?.getTime() ?? Infinity);

  const save = () => {
    if (!props.book || !marksValid) return;
    const newComment = commentRef.current?.value || "";
    const newMarks = parseInt(marksInput, 10);
    setDraft(newComment);
    setEditing(false);
    const restoreDraft = () => {
      notificationContext.addMessage("Failed to save marking", "error");
      setEditing(true); // reopens with the draft and the marks still in place
    };
    fetch(
      `${oc.urlBase}/api/admin/students/${
        result.student
      }/books/${encodeURIComponent(props.book)}/results/${result.id}/comment`,
      {
        method: "POST",
        cache: "no-cache",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${sessionContext.token}`,
        },
        body: JSON.stringify({
          comment: newComment,
          marks: newMarks,
          // what the teacher is looking at, so the audit log records exactly that
          ...(props.shownCode ? { code: props.shownCode } : {}),
          ...(props.shownCode && props.shownDate
            ? { code_date: props.shownDate.toISOString() }
            : {}),
        }),
      }
    )
      .then(async (resp) => {
        if (resp.status !== 200) {
          restoreDraft();
          return;
        }
        const marking: MarkingVersionModel | undefined = (await resp.json())
          ?.marking;
        const by = marking?.marked_by ?? markedBy;
        const date = marking?.marked_date ?? new Date().toISOString();
        // keep the shared results object in sync (as the comment box does)
        result.comment = newComment;
        result.marks = newMarks;
        result["marked-by"] = by;
        result["marked-date"] = date;
        setComment(newComment);
        setMarks(newMarks);
        setMarkedBy(by);
        setMarkedDate(date);
        setDraft(undefined);
        if (result.student && result.id) {
          queryClient.invalidateQueries({
            queryKey: markingHistoryQueryKey(result.student, result.id),
          });
        }
        notificationContext.addMessage("Marking saved", "success");
      })
      .catch((e) => {
        console.log(e);
        restoreDraft();
      });
  };

  const historyButton = markedDate ? (
    <Tooltip title="Marking history">
      <IconButton size="small" onClick={() => setHistoryOpen(true)}>
        <HistoryIcon />
      </IconButton>
    </Tooltip>
  ) : null;

  let content;
  if (editing) {
    content = (
      <Paper sx={{ marginBottom: 1, paddingLeft: 0.5, paddingTop: 0.5 }}>
        {/* comment first, then marks and actions underneath, mirroring the marked view */}
        <Tooltip title="Comment to student. Save: Ctrl+Enter; Discard: Esc">
          <TextField
            size="small"
            fullWidth={true}
            placeholder="Comment to student"
            multiline
            variant="standard"
            autoFocus
            inputRef={commentRef}
            defaultValue={draft ?? comment}
            onKeyUp={(e) => {
              if (e.key === "Escape") setEditing(false);
              else if (e.key === "Enter" && e.ctrlKey) save();
            }}
          />
        </Tooltip>
        <Stack
          direction="row"
          spacing={0.5}
          sx={{ alignItems: "center", paddingTop: 0.5, paddingBottom: 0.5 }}
        >
          {/* same place and neutral look as the marks chip in the marked view, but an obvious input:
              outlined, with steppers and an inset number field. Theme colours keep it readable in dark mode. */}
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              flexShrink: 0,
              height: 28,
              paddingRight: 1,
              borderRadius: "16px",
              border: 1,
              borderColor: marksValid ? "text.secondary" : "error.main",
              color: marksValid ? "text.primary" : "error.main",
              fontSize: "0.8125rem",
              "&:focus-within": {
                borderColor: marksValid ? "primary.main" : "error.main",
                boxShadow: (theme) =>
                  `0 0 0 1px ${
                    marksValid
                      ? theme.palette.primary.main
                      : theme.palette.error.main
                  }`,
              },
            }}
          >
            <Tooltip title="One mark less (↓)">
              <span>
                <IconButton
                  size="small"
                  color="inherit"
                  aria-label="One mark less"
                  disabled={!marksValid || marksInput === "0"}
                  onClick={() => stepMarks(-1)}
                  sx={{ padding: "2px" }}
                >
                  <RemoveIcon sx={{ fontSize: 16 }} />
                </IconButton>
              </span>
            </Tooltip>
            <InputBase
              value={marksInput}
              onChange={(e) => setMarksInput(e.target.value.trim())}
              onFocus={(e) => e.target.select()}
              onKeyDown={(e) => {
                if (e.key === "ArrowUp") {
                  e.preventDefault();
                  stepMarks(1);
                } else if (e.key === "ArrowDown") {
                  e.preventDefault();
                  stepMarks(-1);
                }
              }}
              onKeyUp={(e) => {
                // same shortcuts as the comment field: Ctrl+Enter saves, Esc discards
                if (e.key === "Escape") setEditing(false);
                else if (e.key === "Enter" && e.ctrlKey) save();
              }}
              inputProps={{
                inputMode: "numeric",
                "aria-label": "Marks",
                style: {
                  textAlign: "center",
                  padding: "1px 2px",
                  width: `${Math.max(marksInput.length, 1) + 1.5}ch`,
                  cursor: "text",
                },
              }}
              sx={{
                color: "text.primary",
                fontSize: "inherit",
                fontWeight: 600,
                bgcolor: "action.selected",
                borderRadius: "4px",
                borderBottom: 1,
                borderColor: "text.secondary",
                marginLeft: 0.25,
                marginRight: 0.25,
              }}
            />
            <Tooltip title="One mark more (↑)">
              <span>
                <IconButton
                  size="small"
                  color="inherit"
                  aria-label="One mark more"
                  disabled={
                    marksMax !== undefined &&
                    marksValid &&
                    parseInt(marksInput, 10) >= marksMax
                  }
                  onClick={() => stepMarks(1)}
                  sx={{ padding: "2px" }}
                >
                  <AddIcon sx={{ fontSize: 16 }} />
                </IconButton>
              </span>
            </Tooltip>
            <span>
              {marksMax !== undefined
                ? `/ ${marksMax} ${marksMax === 1 ? "mark" : "marks"}`
                : marksInput === "1"
                  ? "mark"
                  : "marks"}
            </span>
          </Box>
          <Box sx={{ flexGrow: 1 }} />
          <Stack direction="row" sx={{ flexShrink: 0 }}>
            <Tooltip title="Save (Ctrl+Enter)">
              <span>
                <IconButton size="small" disabled={!marksValid} onClick={save}>
                  <SaveIcon />
                </IconButton>
              </span>
            </Tooltip>
            <Tooltip title="Cancel (Esc)">
              <IconButton size="small" onClick={() => setEditing(false)}>
                <CloseIcon />
              </IconButton>
            </Tooltip>
          </Stack>
        </Stack>
      </Paper>
    );
  } else if (!isMarked) {
    content = (
      <Stack direction="row" sx={{ alignItems: "center" }}>
        {props.leading}
        <Box sx={{ flexGrow: 1 }} />
        <Tooltip title="Mark and comment">
          <IconButton onClick={startEditing} size="small">
            <AddCommentIcon />
          </IconButton>
        </Tooltip>
      </Stack>
    );
  } else {
    const markedByText = formatMarkedBy(markedBy, markedDate);
    content = (
      <Box>
        {comment
          ? comment.split("\n").map((line, idx) => (
              <span key={idx}>
                {line}
                <br />
              </span>
            ))
          : null}
        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
          {marks !== undefined && (
            // neutral pill: a coloured chip clashes with the card's green/red/yellow background
            <Chip
              size="small"
              variant="outlined"
              label={formatMarks(marks, marksMax)}
              sx={{
                bgcolor: "background.paper",
                color: "text.primary",
                borderColor: "text.primary",
                fontWeight: 600,
              }}
            />
          )}
          {markedByText && (
            <Typography variant="caption">{markedByText}</Typography>
          )}
          {resubmittedSinceMarking && (
            <Tooltip title="Resubmitted after marking: the code shown may not be what was marked. See the marking history.">
              <WarningAmberIcon fontSize="small" color="warning" />
            </Tooltip>
          )}
          <Box sx={{ flexGrow: 1 }} />
          {historyButton}
          <Tooltip title="Edit marking">
            <IconButton onClick={startEditing} size="small">
              <RateReviewIcon />
            </IconButton>
          </Tooltip>
        </Stack>
      </Box>
    );
  }

  return (
    <>
      {(editing || isMarked) && props.leading ? (
        <Box sx={{ display: "flex" }}>{props.leading}</Box>
      ) : null}
      {content}
      {result.student && result.id && markedDate ? (
        <MarkingHistoryDialog
          open={historyOpen}
          student={result.student}
          studentName={result.name || result.student}
          challenge={result.id}
          challengeTitle={result.title}
          marksMax={marksMax}
          onClose={() => setHistoryOpen(false)}
        />
      ) : null}
    </>
  );
};

export default MarkingPanel;
