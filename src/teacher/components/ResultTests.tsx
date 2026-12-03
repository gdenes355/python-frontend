// Running a challenge's tests from the teacher results view.
// Everything lives here so the feature stays isolated: Python (Pyodide) is only started when the
// provider is enabled (the active book has tests), and the button renders nothing for challenges
// without tests or outside the provider.
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  Tooltip,
} from "@mui/material";
import PlayArrowOutlinedIcon from "@mui/icons-material/PlayArrowOutlined";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import HighlightOffIcon from "@mui/icons-material/HighlightOff";
import useCodeRunner from "../../coderunner/useCodeRunner";
import CodeRunnerState from "../../coderunner/CodeRunnerState";
import BookNodeModel from "../../models/BookNodeModel";
import { TestResults } from "../../models/Tests";
import { AdditionalFilesContents } from "../../models/AdditionalFiles";
import IBookFetcher from "../../book/utils/IBookFetcher";
import SessionContext from "../../auth/contexts/SessionContext";
import NotificationsContext from "../../components/NotificationsContext";
import { absolutisePath } from "../../utils/pathTools";
import { ResultsTooltip } from "../../components/TestResultIndicator";

type ResultsTestRunner = {
  state: CodeRunnerState;
  test: (
    code: string,
    node: BookNodeModel,
    files: AdditionalFilesContents
  ) => Promise<TestResults>;
  kill: () => void;
};

const ResultsTestRunnerContext = createContext<ResultsTestRunner | null>(null);

/** Starts Python for the results view when `enabled`; does nothing otherwise. */
export const ResultsTestRunnerProvider = (props: {
  enabled: boolean;
  children: React.ReactNode;
}) => {
  const runner = useCodeRunner({ enabled: props.enabled });
  // the hook returns a new object every render; expose a value that only changes with the state
  const runnerRef = useRef(runner);
  useEffect(() => {
    runnerRef.current = runner; // only read from click handlers, so updating after render is enough
  });
  const value = useMemo<ResultsTestRunner | null>(
    () =>
      props.enabled
        ? {
            state: runner.state,
            test: async (code, node, files) =>
              (
                await runnerRef.current.test(
                  code,
                  node.tests || [],
                  node.additionalFiles,
                  files,
                  node
                )
              ).results,
            kill: () => runnerRef.current.kill(),
          }
        : null,
    [props.enabled, runner.state]
  );
  return (
    <ResultsTestRunnerContext.Provider value={value}>
      {props.children}
    </ResultsTestRunnerContext.Provider>
  );
};

// results kept in memory for the session, per challenge and exact code (bounded: oldest dropped first)
const RESULTS_CACHE_LIMIT = 500;
const resultsCache = new Map<string, TestResults>();
const cacheKey = (node: BookNodeModel, code: string) => `${node.id}|${code}`;
const cacheResults = (key: string, results: TestResults) => {
  resultsCache.delete(key); // re-insert as newest
  resultsCache.set(key, results);
  if (resultsCache.size > RESULTS_CACHE_LIMIT) {
    const oldest = resultsCache.keys().next().value;
    if (oldest !== undefined) resultsCache.delete(oldest);
  }
};

const loadAdditionalFiles = async (
  node: BookNodeModel,
  bookFetcher: IBookFetcher,
  sessionContext: React.ContextType<typeof SessionContext>
) => {
  const files: AdditionalFilesContents = {};
  for (const file of node.additionalFiles || []) {
    const url = absolutisePath(
      file.filename,
      node.bookMainUrl || bookFetcher.getBookPathAbsolute()
    );
    try {
      const resp = await bookFetcher.fetch(url, sessionContext);
      if (resp.ok) files[file.filename] = await resp.text();
    } catch {
      // a missing file just makes the dependent tests fail
    }
  }
  return files;
};

/** Subtle "run tests" button for a result card, plus the outcome icon once run. */
export const RunTestsButton = (props: {
  challenge?: BookNodeModel;
  /** the code currently shown in the card (student's, starter or solution) */
  code?: string;
  bookFetcher?: IBookFetcher;
}) => {
  const runner = useContext(ResultsTestRunnerContext);
  const sessionContext = useContext(SessionContext);
  const notifications = useContext(NotificationsContext);
  const { challenge, code, bookFetcher } = props;

  const [running, setRunning] = useState(false);
  const [busyDialogOpen, setBusyDialogOpen] = useState(false);
  // results come from the cache for whatever code is on screen, so a run that finishes after the
  // teacher switched to other code can't show up against the wrong code; bump re-renders after a run
  const [, bump] = useState(0);
  const results =
    challenge && code ? resultsCache.get(cacheKey(challenge, code)) : undefined;

  if (!runner || !challenge?.tests?.length || !code || !bookFetcher) {
    return null;
  }

  const run = async () => {
    if (
      runner.state === CodeRunnerState.RUNNING ||
      runner.state === CodeRunnerState.RUNNING_WITH_DEBUGGER ||
      runner.state === CodeRunnerState.AWAITING_INPUT ||
      runner.state === CodeRunnerState.ON_BREAKPOINT
    ) {
      setBusyDialogOpen(true);
      return;
    }
    if (runner.state !== CodeRunnerState.READY) {
      notifications.addMessage(
        "Python is still starting up. Try again in a few seconds.",
        "info"
      );
      return;
    }
    setRunning(true);
    try {
      const files = await loadAdditionalFiles(
        challenge,
        bookFetcher,
        sessionContext
      );
      const res = await runner.test(code, challenge, files);
      cacheResults(cacheKey(challenge, code), res);
      bump((n) => n + 1);
    } catch (e) {
      console.log("failed to run tests", e);
      notifications.addMessage("Could not run the tests", "error");
    } finally {
      setRunning(false);
    }
  };

  return (
    <>
      <Tooltip title="Run the tests on the code shown">
        <span style={{ alignSelf: "center" }}>
          <IconButton
            size="small"
            disabled={running}
            onClick={run}
            sx={{ opacity: 0.6 }}
          >
            {running ? (
              <CircularProgress size={16} />
            ) : (
              <PlayArrowOutlinedIcon fontSize="small" />
            )}
          </IconButton>
        </span>
      </Tooltip>
      {!results ? null : results.every((r) => r.outcome) ? (
        <Tooltip title={`All ${results.length} tests passed`}>
          <CheckCircleOutlineIcon
            fontSize="small"
            color="success"
            sx={{ alignSelf: "center" }}
          />
        </Tooltip>
      ) : (
        // same failing-tests table as students see (inputs, expected, actual)
        <ResultsTooltip testResults={results} isAssessment={false}>
          <HighlightOffIcon
            fontSize="small"
            color="error"
            sx={{ alignSelf: "center" }}
          />
        </ResultsTooltip>
      )}
      <Dialog open={busyDialogOpen} onClose={() => setBusyDialogOpen(false)}>
        <DialogTitle>Python is busy</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Other code is still running. Stop it? Python restarts afterwards, so
            run the tests again once it is ready.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setBusyDialogOpen(false)}>Cancel</Button>
          <Button
            color="error"
            onClick={() => {
              runner.kill();
              setBusyDialogOpen(false);
            }}
          >
            Stop
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};
