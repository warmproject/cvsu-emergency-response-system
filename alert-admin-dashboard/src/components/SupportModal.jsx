import { useEffect, useMemo, useState } from "react";
import { supabase } from "../supabase/supabaseClient";
import {
  ArrowRight,
  Paperclip,
  Send,
  X,
  Image as ImageIcon,
  Trash2,
} from "lucide-react";

const MAX_DESCRIPTION_LENGTH = 500;
const MAX_FILE_SIZE_MB = 5;
const STORAGE_BUCKET = "support-attachments";

export default function SupportModal({
  close,
  user,
  initialEmail = "",
  initialIssueType = "account_problem",
  title = "Support ticket",
  helperText = "Describe the issue so the admin team can respond quickly.",
}) {
  const [email, setEmail] = useState(initialEmail);
  const [issueType, setIssueType] = useState(initialIssueType);
  const [description, setDescription] = useState("");
  const [file, setFile] = useState(null);
  const [filePreview, setFilePreview] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === "Escape") close();
    };

    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [close]);

  useEffect(() => {
    setEmail(initialEmail);
  }, [initialEmail]);

  useEffect(() => {
    setIssueType(initialIssueType);
  }, [initialIssueType]);

  useEffect(() => {
    return () => {
      if (filePreview) URL.revokeObjectURL(filePreview);
    };
  }, [filePreview]);

  const charCount = useMemo(() => description.length, [description]);

  const handleFileChange = (e) => {
    setError("");
    setSuccess("");

    const selected = e.target.files?.[0];
    if (!selected) {
      setFile(null);
      setFilePreview("");
      return;
    }

    const allowedTypes = ["image/png", "image/jpeg"];
    if (!allowedTypes.includes(selected.type)) {
      setError("Only PNG and JPEG images are allowed.");
      e.target.value = "";
      return;
    }

    const maxBytes = MAX_FILE_SIZE_MB * 1024 * 1024;
    if (selected.size > maxBytes) {
      setError(`Image must be ${MAX_FILE_SIZE_MB}MB or smaller.`);
      e.target.value = "";
      return;
    }

    if (filePreview) URL.revokeObjectURL(filePreview);

    setFile(selected);
    setFilePreview(URL.createObjectURL(selected));
  };

  const removeFile = () => {
    if (filePreview) URL.revokeObjectURL(filePreview);
    setFile(null);
    setFilePreview("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    const trimmedDescription = description.trim();

    if (!trimmedDescription) {
      setError("Please add a short description.");
      return;
    }

    if (trimmedDescription.length > MAX_DESCRIPTION_LENGTH) {
      setError(`Description must be ${MAX_DESCRIPTION_LENGTH} characters or less.`);
      return;
    }

    setLoading(true);

    try {
      let attachmentUrl = null;

      if (file) {
        const fileExt = file.name.split(".").pop()?.toLowerCase() || "jpg";
        const fileName = `support-${user?.id || "guest"}-${Date.now()}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from(STORAGE_BUCKET)
          .upload(fileName, file, {
            contentType: file.type,
            upsert: false,
          });

        if (uploadError) {
          setError(uploadError.message);
          return;
        }

        const { data: publicUrlData } = supabase.storage
          .from(STORAGE_BUCKET)
          .getPublicUrl(fileName);

        attachmentUrl = publicUrlData?.publicUrl || null;
      }

      const payload = {
        email: email.trim() || null,
        user_id: user?.id ?? null,
        issue_type: issueType,
        description: trimmedDescription,
        attachment_urls: attachmentUrl ? [attachmentUrl] : null,
      };

      const { error: insertError } = await supabase
        .from("support_tickets")
        .insert([payload]);

      if (insertError) {
        setError(insertError.message);
        return;
      }

      setSuccess("Support ticket sent.");
      setTimeout(() => close(), 900);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={close} role="presentation">
      <div className="modal panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <span className="section-label">Help</span>
            <h3>{title}</h3>
            <p>{helperText}</p>
          </div>

          <button
            type="button"
            className="icon-button"
            onClick={close}
            aria-label="Close support modal"
          >
            <X size={18} />
          </button>
        </div>

        <form className="modal-form" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="support-email">Email</label>
            <div className="field-control">
              <input
                id="support-email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="support-type">Issue type</label>
            <div className="field-control">
              <select
                id="support-type"
                value={issueType}
                onChange={(e) => setIssueType(e.target.value)}
              >
                <option value="login_issue">Login issue</option>
                <option value="ui_glitch">UI glitch</option>
                <option value="feature_request">Feature request</option>
                <option value="account_problem">Account problem</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          <div className="field">
            <label htmlFor="support-image">Image attachment</label>

            <label className="upload-box" htmlFor="support-image">
              <input
                id="support-image"
                type="file"
                accept="image/png,image/jpeg"
                onChange={handleFileChange}
                className="file-input"
              />

              <div className="upload-copy">
                <Paperclip size={18} />
                <span>Upload PNG or JPEG</span>
                <small>Max {MAX_FILE_SIZE_MB}MB</small>
              </div>
            </label>

            {filePreview && (
              <div className="preview-card">
                <img src={filePreview} alt="Attachment preview" />
                <div className="preview-meta">
                  <strong>{file.name}</strong>
                  <span>{Math.round(file.size / 1024)} KB</span>
                </div>
                <button
                  type="button"
                  className="ghost-button preview-remove"
                  onClick={removeFile}
                >
                  <Trash2 size={16} />
                  Remove
                </button>
              </div>
            )}
          </div>

          <div className="field">
            <label htmlFor="support-description">
              Describe the issue
              <span className={`char-count ${charCount > MAX_DESCRIPTION_LENGTH ? "over" : ""}`}>
                {charCount}/{MAX_DESCRIPTION_LENGTH}
              </span>
            </label>

            <div className="field-control textarea-wrap">
              <textarea
                id="support-description"
                placeholder="Tell us what happened, what you expected, and any steps to reproduce it."
                value={description}
                maxLength={MAX_DESCRIPTION_LENGTH}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>

          {error && <div className="error-banner">{error}</div>}
          {success && <div className="success-banner">{success}</div>}

          <div className="modal-actions">
            <button type="button" className="secondary-button" onClick={close}>
              Cancel
            </button>
            <button type="submit" className="primary-button" disabled={loading}>
              {loading ? "Sending…" : <>Send request <ArrowRight size={16} /></>}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}