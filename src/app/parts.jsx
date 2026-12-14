import { useState, useRef, useEffect, useId, useContext } from "preact/hooks";
import { createContext } from "preact";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronRight,
  CloudUpload,
  FileText,
  LoaderCircle,
  X,
  MapPin,
  Search,
  Link2,
  AlertCircle,
  Copy as CopyGlyph,
} from "lucide-preact";
import { arrangements, jobTypes, initialPrefs, boards } from "./domain.js";
import { readResume } from "./resume.js";
import { copyText } from "./client.js";

export const Workspace = createContext(null);
export const useApp = () => useContext(Workspace);
// Unsaved edits follow the job while the user moves between pages in this tab.
// Only explicit saves go to the server. Closing a workspace clears the cache.
export function useJobEdits(kind, job, saved) {
  const { edits } = useApp();
  const key = kind + ":" + job.id;
  const [, refresh] = useState(0);
  function update(value) {
    if (!value || JSON.stringify(value) === JSON.stringify(saved)) edits.delete(key);
    else edits.set(key, value);
    refresh((n) => n + 1);
  }
  return [edits.get(key) || saved, update, edits.has(key)];
}
export function Logo({ home = false }) {
  return (
    <a
      class="logo"
      href={home ? "#home" : "/#home"}
      aria-label={home ? "UpNext dashboard" : "UpNext landing page"}
    >
      <img src="/upnext.svg" width="30" height="30" alt="" />
      UpNext
    </a>
  );
}
export function Button({
  children,
  kind = "",
  arrow = false,
  icon: Icon,
  busy = false,
  className = "",
  href,
  disabled,
  external = false,
  ...props
}) {
  const Tag = href ? "a" : "button";
  return (
    <Tag
      {...(href ? { href } : { type: "button", disabled: busy || disabled })}
      class={`btn ${kind} ${className}`}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      {...props}
    >
      {busy ? <LoaderCircle class="spin" /> : Icon ? <Icon /> : null}
      {children}
      {arrow ? <ArrowRight class="arr" /> : external ? <ArrowUpRight /> : null}
    </Tag>
  );
}
export function IconButton({ icon: Icon, label, className = "", href, ...props }) {
  const Tag = href ? "a" : "button";
  return (
    <Tag
      {...(href ? { href } : { type: "button" })}
      class={`icon-btn ${className}`}
      aria-label={label}
      title={label}
      {...props}
    >
      <Icon />
    </Tag>
  );
}
export function Field({
  label,
  info,
  children,
  icon: Icon,
  options,
  value,
  onValue,
  as = "input",
  className = "",
  ...props
}) {
  const Tag = options ? "select" : as;
  const labelID = useId();
  return (
    <label class={`field ${className}`}>
      <span>
        <span id={labelID}>{label}</span>
        {info && <small>{info}</small>}
      </span>
      <span class={"control" + (Icon ? " has-symbol" : "")}>
        {Icon && <Icon class="lead" />}
        {children || (
          <Tag
            aria-labelledby={labelID}
            {...(options
              ? { onChange: (e) => onValue(e.currentTarget.value) }
              : { onInput: (e) => onValue(e.currentTarget.value) })}
            value={value ?? ""}
            {...props}
          >
            {options?.map((o) => {
              const [key, text] = Array.isArray(o) ? o : [o, o];
              return (
                <option value={key} key={key}>
                  {text}
                </option>
              );
            })}
          </Tag>
        )}
        {options && <ChevronDown class="down" />}
      </span>
    </label>
  );
}
export function Choices({ options, value, onValue, label }) {
  return (
    <fieldset class="choices">
      <legend>{label}</legend>
      <div>
        {options.map((option) => {
          const [key, text] = Array.isArray(option) ? option : [option, option];
          return (
            <button type="button" key={key} aria-pressed={key === value} onClick={() => onValue(key)}>
              {text}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
export function CheckField({ checked, onChange, children, disabled }) {
  return (
    <label class="check-row">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.currentTarget.checked)}
      />
      <span>{children}</span>
    </label>
  );
}
export function ErrorText({ children }) {
  return children ? (
    <p class="error-text" role="alert">
      <AlertCircle />
      {children}
    </p>
  ) : null;
}
export function Modal({ title, kicker, close, children, className = "", locked = false }) {
  const dlg = useRef(null);
  const id = useId();
  const alert = useApp()?.dialogError;
  useEffect(() => {
    const el = dlg.current;
    el.showModal();
    const focus = el.querySelector("[data-focus]");
    focus?.focus({ preventScroll: true });
    return () => el.close();
  }, []);
  return (
    <dialog
      class={`dialog ${className}`}
      ref={dlg}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        if (!locked) close();
      }}
      onClick={(e) => {
        if (!locked && e.target === dlg.current) close();
      }}
    >
      <div class="dialog-inside">
        <div class="dialog-header">
          <div>
            {kicker && <span class="muted">{kicker}</span>}
            <h2 id={id}>{title}</h2>
          </div>
          <IconButton icon={X} label="Close" onClick={close} disabled={locked} />
        </div>
        {children}
        {alert && (
          <div class="dialog-error">
            <ErrorText>{alert}</ErrorText>
          </div>
        )}
      </div>
    </dialog>
  );
}
export function Empty({ title, children, action, icon: Icon = Search }) {
  return (
    <div class="empty">
      <Icon />
      <h3>{title}</h3>
      <p>{children}</p>
      {action}
    </div>
  );
}
export function Copy({ value, label = "Copy", kind = "outline" }) {
  const [copied, set] = useState("");
  return (
    <Button
      icon={copied === "Copied" ? Check : CopyIcon}
      kind={kind}
      disabled={!value}
      onClick={async () => {
        set((await copyText(value)) ? "Copied" : "Select text to copy");
        setTimeout(() => set(""), 2500);
      }}
    >
      {copied || label}
    </Button>
  );
}
function CopyIcon() {
  return <CopyGlyph />;
}
export function Head({ title, description, children }) {
  return (
    <div class="page-head">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {children && <div class="actions">{children}</div>}
    </div>
  );
}
export function SectionTitle({ title, to, action, children }) {
  return (
    <div class="section-title">
      <h2>{title}</h2>
      {to ? (
        <a class="text-link" href={to}>
          {action || "View all"} <ArrowRight />
        </a>
      ) : (
        children
      )}
    </div>
  );
}
export function OptionRow({ icon: Icon, title, body, action, href, onClick, disabled }) {
  const Tag = href ? "a" : "button";
  return (
    <Tag {...(href ? { href } : { onClick, type: "button", disabled })} class="option-row">
      {Icon && <Icon />}
      <span>
        {title}
        {body && <small>{body}</small>}
      </span>
      {action || <ChevronRight />}
    </Tag>
  );
}
export function Upload({ file, onChange, onBusy, onError }) {
  const [drag, setDrag] = useState(false),
    [busy, setBusy] = useState(false);
  async function get(f) {
    if (!f || busy) return;
    setBusy(true);
    onBusy?.(true);
    onError("");
    try {
      onChange(await readResume(f));
    } catch (e) {
      onError(e.message);
    } finally {
      setBusy(false);
      onBusy?.(false);
    }
  }
  if (file)
    return (
      <div class="chosen-file">
        <FileText />
        <div>
          {file.name}
          <small>{Math.max(1, Math.round(file.size / 1024))} KB</small>
        </div>
        <IconButton icon={X} label="Remove file" onClick={() => onChange(null)} />
      </div>
    );
  return (
    <label
      class={"drop" + (drag ? " dragging" : "")}
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        get(e.dataTransfer.files[0]);
      }}
    >
      {busy ? <LoaderCircle class="spin" /> : <CloudUpload />}
      <span>
        {busy ? "Reading your résumé…" : "Upload a résumé"}
        <small>PDF, DOCX or TXT · up to 5 MB</small>
      </span>
      <input
        aria-label="Upload a résumé"
        type="file"
        accept=".pdf,.docx,.txt"
        disabled={busy}
        onChange={(e) => {
          get(e.currentTarget.files[0]);
          e.currentTarget.value = "";
        }}
      />
    </label>
  );
}
export function Links({ profile, set }) {
  return (
    <>
      <Field
        label="LinkedIn"
        icon={Link2}
        placeholder="linkedin.com/in/your-name"
        maxLength={220}
        value={profile.linkedin}
        onValue={(linkedin) => set({ ...profile, linkedin })}
      />
      <Field
        label="GitHub"
        icon={Link2}
        placeholder="Username or profile link"
        maxLength={160}
        value={profile.github}
        onValue={(github) => set({ ...profile, github })}
      />
    </>
  );
}
export function Personal({ profile: p, set, extended = true }) {
  const bind = (key) => ({ value: p[key], onValue: (v) => set({ ...p, [key]: v }) });
  return (
    <>
      <div class="pair">
        <Field
          label="Name"
          placeholder="Your full name"
          autoComplete="name"
          maxLength={100}
          {...bind("name")}
        />
        <Field
          label="Email"
          type="email"
          placeholder="you@example.com"
          autoComplete="email"
          maxLength={150}
          {...bind("email")}
        />
      </div>
      {extended && (
        <div class="pair">
          <Field label="Phone" type="tel" autoComplete="tel" maxLength={30} {...bind("phone")} />
          <Field label="Current location" maxLength={100} {...bind("city")} />
        </div>
      )}
      <Field label="Skills" placeholder="Writing, sales, Excel…" maxLength={600} {...bind("skills")} />
      {extended && (
        <>
          <Field
            label="About you"
            info="Used in drafts"
            as="textarea"
            rows={3}
            maxLength={2400}
            {...bind("summary")}
          />
          <Field label="Work & projects" as="textarea" rows={4} maxLength={8000} {...bind("experience")} />
          <Field
            label="Education & training"
            as="textarea"
            rows={3}
            maxLength={4000}
            {...bind("education")}
          />
          <Field label="Portfolio or website" placeholder="https://" maxLength={200} {...bind("website")} />
        </>
      )}
    </>
  );
}
export function SearchFields({ value: q, set, short = false, advanced = false }) {
  const bind = (key) => ({ value: q[key], onValue: (v) => set({ ...q, [key]: v }) });
  return (
    <>
      <Field
        label="Role or keyword"
        placeholder="e.g. Marketing manager"
        maxLength={160}
        icon={Search}
        {...bind("role")}
      />
      <Field
        label="Location"
        placeholder="City, region or country"
        maxLength={120}
        icon={MapPin}
        {...bind("location")}
      />
      {short ? (
        <Choices
          options={[["", "Any"], ...arrangements]}
          label="Where would you like to work?"
          {...bind("mode")}
        />
      ) : (
        <div class="pair">
          <Field label="Workplace" options={[["", "Any"], ...arrangements]} {...bind("mode")} />
          <Field label="Job type" options={[["", "Any"], ...jobTypes]} {...bind("type")} />
        </div>
      )}
      {advanced && <AdvancedFilters value={q} set={set} />}
    </>
  );
}
export function AdvancedFilters({ value: q, set }) {
  const bind = (key) => ({ value: q[key], onValue: (v) => set({ ...q, [key]: v }) });
  return (
    <>
      <Field
        label="Companies"
        info="Comma-separated"
        placeholder="Any company"
        maxLength={180}
        {...bind("company")}
      />
      <Field
        label="Required keywords"
        placeholder="Skills, experience, eligibility…"
        maxLength={220}
        {...bind("terms")}
      />
      <div class="pair">
        <Field
          type="number"
          label="Minimum annual pay"
          min="0"
          step="any"
          placeholder="Any"
          {...bind("minPay")}
        />
        <Field
          label="Currency"
          options={["INR", "USD", "EUR", "GBP", "CAD", "AUD"]}
          {...bind("currency")}
        />
      </div>
      <p class="hint">
        Only annual ranges in this currency count. The top of the range must meet your minimum.
      </p>
    </>
  );
}
export function Sources({ value: q, set }) {
  const selected = q.sources || initialPrefs.sources;
  const [custom, show] = useState(selected.some((s) => !boards[s]));
  const extra = selected.filter((s) => !boards[s]);
  return (
    <div class="stack compact">
      <fieldset class="sources">
        <legend>Company job boards</legend>
        <div>
          {Object.entries(boards).map(([key, title]) => (
            <CheckField
              key={key}
              checked={selected.includes(key)}
              onChange={(on) =>
                set({ ...q, sources: on ? [...selected, key] : selected.filter((s) => s !== key) })
              }
            >
              {title}
            </CheckField>
          ))}
        </div>
      </fieldset>
      {custom ? (
        <CustomBoards q={q} set={set} extra={extra} />
      ) : (
        <button type="button" class="text-link" onClick={() => show(true)}>
          Add a Greenhouse or Lever board <ArrowUpRight />
        </button>
      )}
    </div>
  );
}
function CustomBoards({ q, set, extra }) {
  const [text, edit] = useState(extra.join(", "));
  return (
    <Field
      label="Additional boards"
      placeholder="greenhouse:company, lever:company"
      maxLength={200}
      value={text}
      onValue={(v) => {
        edit(v);
        set({
          ...q,
          sources: [
            ...q.sources.filter((s) => boards[s]),
            ...v
              .toLowerCase()
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean),
          ],
        });
      }}
    />
  );
}
