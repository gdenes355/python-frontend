import {
  Box,
  Grid2,
  IconButton,
  Paper,
  Stack,
  TextField,
  Tooltip,
} from "@mui/material";
import { useContext, useMemo, useRef, useState } from "react";
import { ChallengeResultComplexModel } from "../Models";
import { PrismLight as SyntaxHighlighter } from "react-syntax-highlighter";
import {
  vs,
  vscDarkPlus,
} from "react-syntax-highlighter/dist/esm/styles/prism";
import VsThemeContext from "../../themes/VsThemeContext";
import CancelIcon from "@mui/icons-material/Cancel";
import DoneIcon from "@mui/icons-material/Done";
import AddCommentIcon from "@mui/icons-material/AddComment";
import SaveIcon from "@mui/icons-material/Save";
import RateReviewIcon from "@mui/icons-material/RateReview";

import { OutletContextType } from "../../auth/AdminWrapper";
import { useOutletContext } from "react-router-dom";
import SessionContext from "../../auth/contexts/SessionContext";
import NotificationsContext from "../../components/NotificationsContext";
import useServerVersionAtLeast from "../../auth/useServerVersionAtLeast";
import MarkingPanel from "./MarkingPanel";
import BookNodeModel from "../../models/BookNodeModel";
import IBookFetcher from "../../book/utils/IBookFetcher";
import useChallengeFile, {
  ChallengeFileKind,
  challengeFilePath,
} from "../hooks/useChallengeFile";
import NotesIcon from "@mui/icons-material/Notes";
import { RunTestsButton } from "./ResultTests";
import LightbulbOutlinedIcon from "@mui/icons-material/LightbulbOutlined";

// register languages which are needed for syntax highlighting
import py from "react-syntax-highlighter/dist/esm/languages/prism/python";

SyntaxHighlighter.registerLanguage("python", py);

type ResultCodePaneProps = {
  results: ChallengeResultComplexModel[];
  book?: string;
  /** challenge id -> book node, for the starter code / solution of each result */
  challenges?: Map<string, BookNodeModel>;
  /** fetcher of the active book, used to load starter code / solutions on demand */
  bookFetcher?: IBookFetcher;
};

type ResultCardProps = {
  result: ChallengeResultComplexModel;
  book?: string;
  challenge?: BookNodeModel;
  bookFetcher?: IBookFetcher;
};

// what the card's code area shows: the student's submission, or a reference from the book
type CodeView = "student" | ChallengeFileKind;

const REFERENCE_LABEL: Record<ChallengeFileKind, string> = {
  starter: "Starter code",
  solution: "Solution",
};

const dateOpts: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
};

type CommentBoxProps = {
  savedComment: string;
  onSaveComment: (comment: string) => void;
  onCancel: () => void;
};

const CommentBox = (props: CommentBoxProps) => {
  const [editing, setEditing] = useState<boolean>(!props.savedComment);

  const inputRef = useRef<HTMLInputElement | null>(null);
  if (editing) {
    return (
      <Paper sx={{ marginBottom: 1 }}>
        <Tooltip title="Comment to student. Save: Ctrl+Enter; Discard: Esc">
          <TextField
            size="small"
            fullWidth={true}
            placeholder="Comment to student"
            multiline
            variant="standard"
            inputRef={(r) => {
              inputRef.current = r;
              r?.focus();
            }}
            inputProps={{
              sx: { paddingLeft: 1 },
            }}
            defaultValue={props.savedComment}
            onKeyUp={(e) => {
              if (e.key === "Escape") {
                setEditing(false);
                props.onCancel();
              } else if (e.key === "Enter" && e.ctrlKey) {
                setEditing(false);
                props.onSaveComment(inputRef.current?.value || "");
              }
            }}
            InputProps={{
              endAdornment: (
                <IconButton
                  size="small"
                  onClick={() => {
                    setEditing(false);
                    props.onSaveComment(inputRef.current?.value || "");
                  }}
                >
                  <SaveIcon />
                </IconButton>
              ),
            }}
          />
        </Tooltip>
      </Paper>
    );
  }
  return (
    <Box>
      {(props.savedComment || "").split("\n").map((line, idx) => (
        <span key={idx}>
          {line}
          <br />
        </span>
      ))}
      <IconButton
        sx={{ float: "right" }}
        onClick={() => setEditing(true)}
        size="small"
      >
        <RateReviewIcon />
      </IconButton>
    </Box>
  );
};

const ResultCard = (props: ResultCardProps) => {
  const themeContext = useContext(VsThemeContext);
  const { result } = props;

  const oc: OutletContextType = useOutletContext();
  const sessionContext = useContext(SessionContext);
  const notificationContext = useContext(NotificationsContext);
  // v1.0+ servers get marks + history (MarkingPanel); older ones keep the plain comment box below
  const isV1 = useServerVersionAtLeast(1.0);

  const [comment, setComment] = useState(result.comment);

  const onSaveComment = (comment: string) => {
    if (!props.book) return;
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
        body: JSON.stringify({ comment }),
      }
    )
      .then((resp) => {
        if (resp.status === 200) {
          notificationContext.addMessage("Comment saved", "success");
          result.comment = comment;
          setCommentVisible(!!result.comment);
          setComment(comment);
        } else {
          notificationContext.addMessage("Failed to save comment", "error");
        }
      })
      .catch((e) => {
        console.log(e);
      });
  };

  const [commentVisible, setCommentVisible] = useState<boolean>(
    !!result.comment
  );

  const [code, setCode] = useState<string>(
    result["correct-code"] || result["wrong-code"] || ""
  );

  const [date, setDate] = useState<Date | undefined>(
    result["correct-date"]
      ? new Date(result["correct-date"])
      : result["wrong-date"]
      ? new Date(result["wrong-date"])
      : undefined
  );

  const [outcome, setOutcome] = useState<number>(
    result.correct === true ? 1 : -1
  );

  // starter code / solution from the book, fetched on first view (marking still uses the student's code)
  const [view, setView] = useState<CodeView>("student");
  const reference = useChallengeFile(
    props.bookFetcher,
    props.challenge,
    view === "student" ? "starter" : view,
    view !== "student"
  );
  const hasStarter = !!challengeFilePath(props.challenge, "starter");
  const hasSolution = !!challengeFilePath(props.challenge, "solution");
  // run-tests controls (render nothing for challenges without tests); placed below the code:
  // on the add-comment line when there is no comment, otherwise on their own line above it
  const runTests = (
    <RunTestsButton
      challenge={props.challenge}
      code={view === "student" ? code : reference.data}
      bookFetcher={props.bookFetcher}
    />
  );
  const shownCode =
    view === "student"
      ? code
      : reference.isLoading
      ? "# loading..."
      : reference.error
      ? `# ${reference.error.message}`
      : reference.data ?? "";

  const backgroundColor = useMemo(() => {
    if (view !== "student") {
      // neutral, so a reference can't be mistaken for the student's work
      return themeContext.theme === "vs-dark" ? "#333333" : "#e8e8e8";
    }
    switch (outcome) {
      case 1:
        return themeContext.theme === "vs-dark" ? "#004b00" : "#99ff99";
      case -1:
        return themeContext.theme === "vs-dark" ? "#4b0000" : "#ff9999";
      case 0:
        return themeContext.theme === "vs-dark" ? "#4b4b00" : "#ffff99";

      default:
        return "none";
    }
  }, [outcome, themeContext, view]);

  return (
    <Box sx={{ backgroundColor, paddingLeft: 1, paddingRight: 1 }}>
      <Grid2 container spacing={2} style={{ display: "flex" }}>
        <Grid2>{`${result.name || result.student} for challenge ${
          result.title
        }`}</Grid2>
        <Grid2 sx={{ flexGrow: 1, justifyContent: "center", display: "flex" }}>
          {view === "student"
            ? date?.toLocaleString("en-gb", dateOpts)
            : REFERENCE_LABEL[view]}
        </Grid2>
        <Grid2 sx={{ flexGrow: 1, justifyContent: "right", display: "flex" }}>
          {hasStarter ? (
            <Tooltip title="Show the starter code">
              <IconButton
                size="small"
                onClick={() => setView("starter")}
                color={view === "starter" ? "primary" : "default"}
                sx={{ opacity: view === "starter" ? 1 : 0.6 }}
              >
                <NotesIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          ) : undefined}
          {hasSolution ? (
            <Tooltip title="Show the solution">
              <IconButton
                size="small"
                onClick={() => setView("solution")}
                color={view === "solution" ? "primary" : "default"}
                sx={{ opacity: view === "solution" ? 1 : 0.6 }}
              >
                <LightbulbOutlinedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          ) : undefined}
          {result["correct-code"] ? (
            <Tooltip title="Show last correct submission">
              <IconButton
                onClick={() => {
                  setView("student");
                  setCode(result["correct-code"] || "");
                  if (result["correct-date"])
                    setDate(new Date(result["correct-date"]));
                  setOutcome(1);
                }}
              >
                <DoneIcon color="success" />
              </IconButton>
            </Tooltip>
          ) : undefined}
          {result["wrong-code"] ? (
            <Tooltip title="Show last incorrect submission">
              <IconButton
                onClick={() => {
                  setView("student");
                  setCode(result["wrong-code"] || "");
                  if (result["wrong-date"])
                    setDate(new Date(result["wrong-date"]));
                  setOutcome(result.correct ? 0 : -1);
                }}
              >
                <CancelIcon color="error" />
              </IconButton>
            </Tooltip>
          ) : undefined}
        </Grid2>
      </Grid2>
      {shownCode ? (
        <SyntaxHighlighter
          children={shownCode}
          language="py"
          customStyle={{ fontSize: "1.0em" }}
          style={themeContext.theme === "vs-dark" ? vscDarkPlus : vs}
        />
      ) : undefined}
      {isV1 ? (
        <MarkingPanel
          result={result}
          book={props.book}
          shownCode={code}
          shownDate={date}
          leading={runTests}
        />
      ) : commentVisible ? (
        <>
          <Box sx={{ display: "flex" }}>{runTests}</Box>
          <CommentBox
            savedComment={comment || ""}
            onSaveComment={onSaveComment}
            onCancel={() => setCommentVisible(!!comment)}
          />
        </>
      ) : !comment ? (
        <Stack direction="row" sx={{ alignItems: "center" }}>
          {runTests}
          <Box sx={{ flexGrow: 1 }} />
          <Tooltip title="Add comment">
            <IconButton onClick={() => setCommentVisible(true)} size="small">
              <AddCommentIcon />
            </IconButton>
          </Tooltip>
        </Stack>
      ) : (
        <Box sx={{ display: "flex" }}>{runTests}</Box>
      )}
    </Box>
  );
};

const ResultCodePane = (props: ResultCodePaneProps) => {
  return (
    <Stack spacing={1} sx={{ paddingLeft: 1, paddingRight: 1 }}>
      {props.results
        .sort((a, b) =>
          (a.name || a.student || "").localeCompare(b.name || b.student || "")
        )
        .map((res) => (
          <ResultCard
            key={`${res.student}-${res.id}`}
            result={res}
            book={props.book}
            challenge={res.id ? props.challenges?.get(res.id) : undefined}
            bookFetcher={props.bookFetcher}
          />
        ))}
    </Stack>
  );
};

export default ResultCodePane;
