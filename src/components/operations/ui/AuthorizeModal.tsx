import type * as React from "react";
import { useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Modal } from "./Modal";
import { Button } from "./Button";
import { Input } from "./Fields";

interface Props {
  open: boolean;
  onClose: () => void;
  /** called with the typed password; return true when it is correct, or an error text to show */
  verify: (password: string) => Promise<true | string>;
  /** called after verify() returned true (the modal closes itself first) */
  onAuthorized: () => void;
  title?: string;
}

/** "Authorize here to see Password" - asks for the sign-in password before a hidden password is revealed */
export const AuthorizeModal: React.FC<Props> = ({
  open,
  onClose,
  verify,
  onAuthorized,
  title = "Authorize here to see Password",
}) => {
  const [pw, setPw] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // fresh every time it opens
  useEffect(() => {
    if (!open) return;
    setPw("");
    setShow(false);
    setError("");
    setBusy(false);
  }, [open]);

  const close = () => {
    if (!busy) onClose();
  };

  const submit = async () => {
    if (busy) return;
    if (!pw) {
      setError("Enter your password");
      return;
    }
    setBusy(true);
    setError("");
    const res = await verify(pw);
    if (res === true) {
      setPw("");
      setBusy(false);
      onClose();
      onAuthorized();
      return;
    }
    setBusy(false);
    setError(res || "Incorrect password");
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title={title}
      width="max-w-md"
      footer={
        <>
          <Button variant="outline" disabled={busy} onClick={close}>
            Close
          </Button>
          <Button loading={busy} onClick={() => void submit()}>
            Submit
          </Button>
        </>
      }
    >
      <div className="space-y-1.5">
        <label
          htmlFor="authorize-password"
          className="block text-sm font-bold text-ink"
        >
          Enter Password
        </label>
        <div className="relative">
          <Input
            id="authorize-password"
            autoFocus
            type={show ? "text" : "password"}
            autoComplete="current-password"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            value={pw}
            disabled={busy}
            className={`pr-10 ${error ? "border-danger" : ""}`}
            onChange={(e) => {
              setPw(e.target.value);
              if (error) setError("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void submit();
              }
            }}
          />
          <button
            type="button"
            aria-label={show ? "Hide password" : "Show password"}
            onClick={() => setShow((s) => !s)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-mute hover:text-ink"
          >
            {show ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
        {error && (
          <span className="block text-xs font-semibold text-danger">
            {error}
          </span>
        )}
      </div>
    </Modal>
  );
};
