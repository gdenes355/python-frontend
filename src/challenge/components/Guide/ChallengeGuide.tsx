import React, {
  useContext,
  useEffect,
  useImperativeHandle,
  useState,
} from "react";
import ChallengeContext from "../../ChallengeContext";
import Guide from "../../../components/Guide";
import {
  Box,
  Chip,
  Fade,
  Paper,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { ChallengeFeedback } from "../../../models/Tests";
import { formatMarkedBy, formatMarks } from "../../../utils/marking";

type ChallengeGuideProps = {
  initialMd: string;
  challengeId?: string;
  turtleExampleImage?: string;
  feedback?: ChallengeFeedback;
  /** the challenge's maximum marks, if the book sets one */
  marksMax?: number;

  isEditing?: boolean;
  isLoading?: boolean;
};

type ChallengeGuideRef = {
  getValue(): string;
};

const ChallengeGuide = React.forwardRef<ChallengeGuideRef, ChallengeGuideProps>(
  (props, ref) => {
    const challengeContext = useContext(ChallengeContext);

    const [md, setMd] = useState<string>(props.initialMd || "");

    useEffect(() => {
      setMd(props.initialMd);
    }, [props.initialMd]);

    useImperativeHandle(ref, () => ({
      getValue: () => md,
    }));

    const markedBy = formatMarkedBy(
      props.feedback?.markedBy,
      props.feedback?.markedDate,
    );

    if (challengeContext?.isEditing && props.isEditing) {
      return (
        <Box sx={{ height: "100%", display: "flex" }}>
          <TextField
            multiline
            margin="dense"
            value={md}
            onChange={(e) => setMd(e.target.value)}
            variant="standard"
            InputProps={{ disableUnderline: true }}
            sx={{ width: "50%", height: "100%", overflowY: "auto" }}
          />
          <Box sx={{ width: "50%", height: "100%", overflowY: "auto" }}>
            <Guide
              challengeId={props.challengeId}
              md={md}
              turtleExampleImage={props.turtleExampleImage}
            />
          </Box>
        </Box>
      );
    }
    if (props.isLoading) {
      return (
        <Fade in={props.isLoading} timeout={500}>
          <div>
            <Typography variant="h3">
              <Skeleton />
            </Typography>
            <Skeleton />
            <Skeleton />
            <Skeleton />
          </div>
        </Fade>
      );
    }
    return (
      <>
        <Guide
          challengeId={props.challengeId}
          md={md}
          turtleExampleImage={props.turtleExampleImage}
        />
        {props.feedback ? (
          <Paper
            sx={{
              marginBottom: 10,
              padding: 1,
              border: 1,
              borderColor: "error.main",
            }}
            elevation={8}
          >
            {/* marks / marked-by / marked-date only come from server v1.0+; older servers render as before */}
            {props.feedback.marks !== undefined ? (
              <Stack
                direction="row"
                spacing={1}
                sx={{ alignItems: "baseline", justifyContent: "space-between" }}
              >
                <h3 style={{ marginTop: 0 }}>Feedback</h3>
                <Chip
                  size="small"
                  color="primary"
                  label={formatMarks(props.feedback.marks, props.marksMax)}
                />
              </Stack>
            ) : (
              <h3 style={{ marginTop: 0 }}>Feedback</h3>
            )}
            {props.feedback.comment ? (
              <p>
                {props.feedback.comment.split("\n").map((line, idx) => (
                  <span key={idx}>
                    {line}
                    <br />
                  </span>
                ))}
              </p>
            ) : null}
            {markedBy ? (
              <Typography variant="caption" color="text.secondary">
                {markedBy}
              </Typography>
            ) : null}
          </Paper>
        ) : null}
      </>
    );
  },
);

export default ChallengeGuide;
export type { ChallengeGuideRef };
