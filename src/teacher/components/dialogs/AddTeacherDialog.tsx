import { useEffect, useMemo, useState } from "react";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";

type AddTeacherDialogProps = {
  open: boolean;
  /** lower-case emails of current teachers, to flag duplicates */
  existingEmails: Set<string>;
  onInputEntered: (email: string) => void;
  onClose: () => void;
};

// same check as the server
const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const AddTeacherDialog = (props: AddTeacherDialogProps) => {
  const { open, existingEmails } = props;
  const [email, setEmail] = useState("");

  useEffect(() => {
    if (open) setEmail("");
  }, [open]);

  const normalised = email.trim().toLowerCase();
  const error = useMemo(() => {
    if (!normalised) return undefined;
    if (!EMAIL_REGEX.test(normalised)) return "Not a valid email address";
    if (existingEmails.has(normalised)) return "Already a teacher";
    return undefined;
  }, [normalised, existingEmails]);
  const canAdd = !!normalised && !error;

  const submit = () => {
    if (canAdd) props.onInputEntered(normalised);
  };

  return (
    <Dialog open={open} onClose={props.onClose} fullWidth maxWidth="sm">
      <DialogTitle>Add teacher</DialogTitle>
      <DialogContent>
        <DialogContentText>
          Teachers can see all classes and results, and manage books and other
          teachers. The change applies after the servers are restarted.
        </DialogContentText>
        <TextField
          autoFocus
          margin="dense"
          label="Email address"
          placeholder="jane.doe@school.com"
          type="email"
          value={email}
          error={!!error}
          helperText={error || " "}
          fullWidth
          variant="standard"
          autoComplete="off"
          onChange={(e) => setEmail(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit();
          }}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={props.onClose}>Cancel</Button>
        <Button disabled={!canAdd} onClick={submit}>
          Add
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default AddTeacherDialog;
