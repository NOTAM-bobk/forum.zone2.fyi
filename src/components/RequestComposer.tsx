import {
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { ApiError, errorMessage } from "../lib/api";
import { CATEGORIES } from "../lib/categories";
import { findSimilarRequests } from "../lib/similar";
import type {
  CategoryKey,
  FeatureRequest,
  NewRequestInput,
} from "../lib/types";
import {
  AlertIcon,
  ArrowUpIcon,
  CheckIcon,
  InfoIcon,
  XIcon,
} from "./Icons";
import { Modal } from "./Modal";

interface RequestComposerProps {
  initialTitle?: string;
  initialCategory?: CategoryKey | "";
  requests: FeatureRequest[];
  onClose: () => void;
  onSubmit: (input: NewRequestInput) => Promise<FeatureRequest>;
  onViewRequest: (id: string) => void;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type FieldName =
  | "title"
  | "category"
  | "description"
  | "useCase"
  | "authorName"
  | "contactEmail"
  | "confirmed";

const FIELD_ORDER: FieldName[] = [
  "title",
  "category",
  "description",
  "useCase",
  "authorName",
  "contactEmail",
  "confirmed",
];

function focusField(field: string): void {
  const ids: Record<string, string> = {
    title: "composer-title",
    description: "composer-description",
    useCase: "composer-use-case",
    authorName: "composer-author",
    contactEmail: "composer-email",
    confirmed: "composer-confirm",
  };

  const element = ids[field]
    ? document.getElementById(ids[field])
    : document.querySelector<HTMLInputElement>('input[name="composer-category"]');
  element?.focus();
}

export function RequestComposer({
  initialTitle = "",
  initialCategory = "",
  requests,
  onClose,
  onSubmit,
  onViewRequest,
}: RequestComposerProps) {
  const [title, setTitle] = useState(initialTitle.slice(0, 70));
  const [category, setCategory] = useState<CategoryKey | "">(initialCategory);
  const [description, setDescription] = useState("");
  const [useCase, setUseCase] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  const similarRequests = useMemo(
    () => findSimilarRequests(title, requests),
    [title, requests],
  );
  const isBug = category === "bug-report";

  function clearFieldError(field: FieldName) {
    setErrors((previous) => {
      if (!(field in previous)) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  }

  function handleRequestClose() {
    if (!submitting) onClose();
  }

  function validate(): Record<string, string> {
    const next: Record<string, string> = {};
    const cleanTitle = title.replace(/\s+/g, " ").trim();
    const cleanDescription = description.trim();
    const cleanUseCase = useCase.trim();
    const cleanAuthor = authorName.replace(/\s+/g, " ").trim();
    const cleanEmail = contactEmail.trim().toLowerCase();

    if (cleanTitle.length < 4) {
      next.title = "Give it a title with at least 4 characters.";
    } else if (cleanTitle.length > 70) {
      next.title = "Keep the title to 70 characters or fewer.";
    }

    if (!category) {
      next.category = "Pick the category that fits best.";
    }

    if (cleanDescription.length < 20) {
      next.description =
        "Add at least 20 characters so others understand the request.";
    } else if (cleanDescription.length > 400) {
      next.description = "Keep the description to 400 characters or fewer.";
    }

    if (cleanUseCase.length < 10) {
      next.useCase = isBug
        ? "Tell us how this affects you."
        : "Tell us what this would help you do.";
    } else if (cleanUseCase.length > 300) {
      next.useCase = "Keep this to 300 characters or fewer.";
    }

    if (cleanAuthor.length > 0 && (cleanAuthor.length < 2 || cleanAuthor.length > 32)) {
      next.authorName = "Use 2 to 32 characters, or leave it blank.";
    }

    if (
      cleanEmail.length > 0 &&
      (cleanEmail.length > 254 || !EMAIL_PATTERN.test(cleanEmail))
    ) {
      next.contactEmail = "Enter a valid email address, or leave it blank.";
    }

    if (!confirmed) {
      next.confirmed =
        "Please confirm this is a new request and not a duplicate.";
    }

    return next;
  }

  function handleInvalid(nextErrors: Record<string, string>) {
    const first = FIELD_ORDER.find((field) => field in nextErrors);
    if (first) window.requestAnimationFrame(() => focusField(first));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    setFormError(null);
    const nextErrors = validate();
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      handleInvalid(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        title: title.replace(/\s+/g, " ").trim(),
        description: description.trim(),
        useCase: useCase.trim(),
        category: category as CategoryKey,
        authorName: authorName.replace(/\s+/g, " ").trim(),
        contactEmail: contactEmail.trim().toLowerCase(),
        isNewRequest: confirmed,
      });
    } catch (error) {
      if (error instanceof ApiError && Object.keys(error.fields).length > 0) {
        setErrors(error.fields);
        handleInvalid(error.fields);
      } else {
        setFormError(
          errorMessage(error, "Your request could not be posted. Please try again."),
        );
      }
      setSubmitting(false);
    }
  }

  const hasErrors = Object.keys(errors).length > 0;

  return (
    <Modal
      open
      onClose={handleRequestClose}
      labelledBy="composer-heading"
      variant="sheet"
      initialFocusRef={titleRef}
    >
      <div className="sheet">
        <div className="sheet__head">
          <div>
            <p className="sheet__kicker">New request</p>
            <h2 id="composer-heading" className="sheet__title">
              Share an idea or a bug
            </h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label="Close request form"
            onClick={handleRequestClose}
            disabled={submitting}
          >
            <XIcon size={20} />
          </button>
        </div>

        <form className="sheet__form" onSubmit={handleSubmit} noValidate>
          <div className="sheet__body">
            {(hasErrors || formError) && (
              <div className="form-alert" role="alert">
                <AlertIcon size={18} />
                <div>
                  <strong>
                    {formError ? "Your request was not posted." : "Check the highlighted fields."}
                  </strong>
                  <span>
                    {formError ?? "Fix the items below, then post your request."}
                  </span>
                </div>
              </div>
            )}

            <section className="form-section" aria-labelledby="form-idea-heading">
              <h3 id="form-idea-heading" className="form-section__title">
                {isBug ? "The bug" : "The idea"}
              </h3>

              <div className="field">
                <div className="field__top">
                  <label className="field__label" htmlFor="composer-title">
                    Title <span className="req" aria-hidden="true">*</span>
                  </label>
                  <span className="field__count" aria-hidden="true">
                    {title.length}/70
                  </span>
                </div>
                <input
                  ref={titleRef}
                  id="composer-title"
                  className="input"
                  type="text"
                  value={title}
                  onChange={(event) => {
                    setTitle(event.target.value);
                    clearFieldError("title");
                  }}
                  maxLength={70}
                  placeholder={
                    isBug
                      ? "e.g. Calendar drops workouts after watch sync"
                      : "e.g. Show weekly time in zone 2"
                  }
                  autoComplete="off"
                  aria-invalid={Boolean(errors.title)}
                  aria-describedby={
                    errors.title
                      ? "composer-title-hint composer-title-error"
                      : "composer-title-hint"
                  }
                />
                <p id="composer-title-hint" className="field__hint">
                  Say what you want to see or what went wrong, in a few words.
                </p>
                {errors.title && (
                  <p id="composer-title-error" className="field__error">
                    {errors.title}
                  </p>
                )}

                {similarRequests.length > 0 && (
                  <div
                    className="similar"
                    role="region"
                    aria-label="Similar requests already on the board"
                  >
                    <div className="similar__head">
                      <InfoIcon size={16} />
                      <span>Already on the board</span>
                    </div>
                    <p className="similar__copy">
                      Check these first so votes stay together.
                    </p>
                    <ul className="similar__list">
                      {similarRequests.map((request) => (
                        <li key={request.id}>
                          <button
                            type="button"
                            className="similar__item"
                            onClick={() => onViewRequest(request.id)}
                            aria-label={`View ${request.title}, ${request.voteCount} ${
                              request.voteCount === 1 ? "vote" : "votes"
                            }`}
                          >
                            <span className="similar__title">{request.title}</span>
                            <span className="similar__meta" aria-hidden="true">
                              <ArrowUpIcon size={11} strokeWidth={2.5} />
                              {request.voteCount}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <fieldset className="field field--category">
                <legend className="field__label">
                  Category <span className="req" aria-hidden="true">*</span>
                </legend>
                <div className="cat-grid">
                  {CATEGORIES.map((item) => (
                    <label className="cat-option" key={item.key}>
                      <input
                        className="sr-only"
                        type="radio"
                        name="composer-category"
                        value={item.key}
                        checked={category === item.key}
                        onChange={() => {
                          setCategory(item.key);
                          clearFieldError("category");
                        }}
                        aria-invalid={Boolean(errors.category)}
                        aria-describedby={
                          errors.category ? "composer-category-error" : undefined
                        }
                      />
                      <span className="cat-option__inner">
                        <span
                          className={`category-dot category-dot--${item.key}`}
                          aria-hidden="true"
                        />
                        <span className="cat-option__label">{item.label}</span>
                        <span className="cat-option__check" aria-hidden="true">
                          {category === item.key && (
                            <CheckIcon size={13} strokeWidth={2.8} />
                          )}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
                {errors.category && (
                  <p id="composer-category-error" className="field__error">
                    {errors.category}
                  </p>
                )}
              </fieldset>

              <div className="field">
                <div className="field__top">
                  <label className="field__label" htmlFor="composer-description">
                    {isBug ? "What goes wrong?" : "What should it do?"}{" "}
                    <span className="req" aria-hidden="true">*</span>
                  </label>
                  <span className="field__count" aria-hidden="true">
                    {description.length}/400
                  </span>
                </div>
                <textarea
                  id="composer-description"
                  className="input textarea"
                  value={description}
                  onChange={(event) => {
                    setDescription(event.target.value);
                    clearFieldError("description");
                  }}
                  maxLength={400}
                  rows={4}
                  placeholder={
                    isBug
                      ? "Describe what happened, where it happened, and what you expected instead."
                      : "Describe how it would work and where it lives in zone2."
                  }
                  aria-invalid={Boolean(errors.description)}
                  aria-describedby={
                    errors.description ? "composer-description-error" : undefined
                  }
                />
                {errors.description && (
                  <p id="composer-description-error" className="field__error">
                    {errors.description}
                  </p>
                )}
              </div>
            </section>

            <section className="form-section" aria-labelledby="form-why-heading">
              <h3 id="form-why-heading" className="form-section__title">
                Why it matters
              </h3>
              <div className="field">
                <div className="field__top">
                  <label className="field__label" htmlFor="composer-use-case">
                    {isBug ? "How does it affect you?" : "What problem would it solve?"}{" "}
                    <span className="req" aria-hidden="true">*</span>
                  </label>
                  <span className="field__count" aria-hidden="true">
                    {useCase.length}/300
                  </span>
                </div>
                <textarea
                  id="composer-use-case"
                  className="input textarea"
                  value={useCase}
                  onChange={(event) => {
                    setUseCase(event.target.value);
                    clearFieldError("useCase");
                  }}
                  maxLength={300}
                  rows={3}
                  placeholder={
                    isBug
                      ? "e.g. I lose my planned workouts every time I reconnect my watch."
                      : "e.g. I plan my week on Sunday and want to see my easy-volume target at a glance."
                  }
                  aria-invalid={Boolean(errors.useCase)}
                  aria-describedby={
                    errors.useCase ? "composer-use-case-error" : undefined
                  }
                />
                {errors.useCase && (
                  <p id="composer-use-case-error" className="field__error">
                    {errors.useCase}
                  </p>
                )}
              </div>
            </section>

            <section className="form-section" aria-labelledby="form-about-heading">
              <h3 id="form-about-heading" className="form-section__title">
                About you
              </h3>
              <div className="form-grid">
                <div className="field">
                  <div className="field__top">
                    <label className="field__label" htmlFor="composer-author">
                      Your name <span className="field__optional">(optional)</span>
                    </label>
                    <span className="field__count" aria-hidden="true">
                      {authorName.length}/32
                    </span>
                  </div>
                  <input
                    id="composer-author"
                    className="input"
                    type="text"
                    value={authorName}
                    onChange={(event) => {
                      setAuthorName(event.target.value);
                      clearFieldError("authorName");
                    }}
                    maxLength={32}
                    placeholder="e.g. Maya R."
                    autoComplete="name"
                    aria-invalid={Boolean(errors.authorName)}
                    aria-describedby={
                      errors.authorName
                        ? "composer-author-hint composer-author-error"
                        : "composer-author-hint"
                    }
                  />
                  <p id="composer-author-hint" className="field__hint">
                    Shown on the board. Leave blank to stay anonymous.
                  </p>
                  {errors.authorName && (
                    <p id="composer-author-error" className="field__error">
                      {errors.authorName}
                    </p>
                  )}
                </div>

                <div className="field">
                  <div className="field__top">
                    <label className="field__label" htmlFor="composer-email">
                      Email <span className="field__optional">(optional)</span>
                    </label>
                    <span className="field__count" aria-hidden="true">
                      {contactEmail.length}/254
                    </span>
                  </div>
                  <input
                    id="composer-email"
                    className="input"
                    type="email"
                    value={contactEmail}
                    onChange={(event) => {
                      setContactEmail(event.target.value);
                      clearFieldError("contactEmail");
                    }}
                    maxLength={254}
                    placeholder="you@example.com"
                    autoComplete="email"
                    inputMode="email"
                    aria-invalid={Boolean(errors.contactEmail)}
                    aria-describedby={
                      errors.contactEmail
                        ? "composer-email-hint composer-email-error"
                        : "composer-email-hint"
                    }
                  />
                  <p id="composer-email-hint" className="field__hint">
                    Never shown publicly. Only used to ask about this request.
                  </p>
                  {errors.contactEmail && (
                    <p id="composer-email-error" className="field__error">
                      {errors.contactEmail}
                    </p>
                  )}
                </div>
              </div>
            </section>

            <div className="confirm-wrap">
              <label className="confirm">
                <input
                  id="composer-confirm"
                  type="checkbox"
                  checked={confirmed}
                  onChange={(event) => {
                    setConfirmed(event.target.checked);
                    clearFieldError("confirmed");
                  }}
                  aria-invalid={Boolean(errors.confirmed)}
                  aria-describedby={
                    errors.confirmed ? "composer-confirmed-error" : undefined
                  }
                />
                <span className="confirm__box" aria-hidden="true">
                  <CheckIcon size={14} strokeWidth={2.8} />
                </span>
                <span className="confirm__text">
                  I checked the board and did not find the same request or bug.{" "}
                  <span className="req" aria-hidden="true">*</span>
                </span>
              </label>
              {errors.confirmed && (
                <p id="composer-confirmed-error" className="field__error">
                  {errors.confirmed}
                </p>
              )}
            </div>
          </div>

          <div className="sheet__foot">
            <p className="sheet__foot-note">
              Posts are public. Your email stays private.
            </p>
            <div className="sheet__foot-actions">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={handleRequestClose}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn--primary"
                aria-busy={submitting || undefined}
                disabled={submitting}
              >
                {submitting && <span className="spinner" aria-hidden="true" />}
                {submitting ? "Posting…" : "Post request"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </Modal>
  );
}
