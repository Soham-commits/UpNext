import { uploadMB } from "./environment.js";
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
import {
  arrangements,
  jobTypes,
  initialPrefs,
  boards,
  boardFromInput,
  maxBoards,
  normalized,
  plural,
  monthName,
  postingWindows,
  payPeriods,
} from "./domain.js";
import { readResume } from "./resume.js";
import { api, copyText, download, documentBlob } from "./client.js";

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
export function useDownload() {
  const { documents, toast } = useApp();
  return async (id) => {
    try {
      const file = documents.find((doc) => doc.id === id);
      if (!file) throw new Error("Choose a file from this profile.");
      download(await documentBlob(id), file.name);
    } catch (e) {
      toast(e.message, true);
    }
  };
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
        <small>PDF, DOCX or TXT · up to {uploadMB} MB</small>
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
function monthOptions(selected) {
  const now = new Date();
  const months = Array.from({ length: 24 }, (_, n) => {
    const date = new Date(now.getFullYear(), now.getMonth() + n, 1);
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0");
  });
  if (selected && !months.includes(selected)) months.unshift(selected);
  return [["", "Any time"], ...months.map((m) => [m, monthName(m)])];
}
export function SearchFields({ value: q, set, short = false, advanced = false, within }) {
  const bind = (key) => ({ value: q[key], onValue: (v) => set({ ...q, [key]: v }) });
  return (
    <>
      <Field
        label="Role or keyword"
        placeholder="e.g. Software engineer, Marketing"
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
      <div class="pair tight search-pair">
        <Field
          label="Workplace"
          options={within?.mode ? [within.mode] : [["", "Any"], ...arrangements]}
          {...bind("mode")}
          disabled={!!within?.mode}
        />
        <Field
          label="Job type"
          options={within?.type ? [within.type] : [["", "Any"], ...jobTypes]}
          {...bind("type")}
          disabled={!!within?.type}
        />
      </div>
      {(!short || q.type === "Internship" || q.start) && (
        <>
          <div class="pair tight search-pair">
            <Field
              label="Preferred start"
              options={monthOptions(q.start)}
              value={q.start}
              disabled={within?.confirmedStart && !!within.start}
              onValue={(start) => set({ ...q, start, confirmedStart: !!start && !!q.confirmedStart })}
            />
            <Field
              label="Graduation year"
              placeholder="Optional"
              inputMode="numeric"
              pattern="20[0-9]{2}"
              disabled={!!within?.graduation}
              maxLength={4}
              {...bind("graduation")}
            />
          </div>
          {!short && q.start && (
            <CheckField
              checked={!!q.confirmedStart}
              disabled={within?.confirmedStart && !!within.start}
              onChange={(confirmedStart) => set({ ...q, confirmedStart })}
            >
              Only show confirmed {monthName(q.start)} starts
            </CheckField>
          )}
          {q.start && !q.confirmedStart && (
            <p class="hint">Confirmed starts appear first. Other openings may need a date check.</p>
          )}
        </>
      )}
      {!short && (
        <Field
          label="Date posted"
          options={
            within?.postedWithin
              ? Object.entries(postingWindows).filter(([n]) => Number(n) <= Number(within.postedWithin))
              : [["", "Any time"], ...Object.entries(postingWindows)]
          }
          {...bind("postedWithin")}
        />
      )}
      {!short && (
        <CheckField
          checked={!!(within?.inApp || q.inApp)}
          disabled={!!within?.inApp}
          onChange={(inApp) => set({ ...q, inApp })}
        >
          Only show forms UpNext can help fill
        </CheckField>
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
      <div class="pair tight search-pair">
        <Field type="number" label="Minimum pay" min="0" step="any" placeholder="Any" {...bind("minPay")} />
        <Field
          label="Pay period"
          options={Object.entries(payPeriods)}
          value={q.payPeriod || "year"}
          onValue={(payPeriod) => set({ ...q, payPeriod })}
        />
      </div>
      {q.minPay && (
        <>
          <Field
            label="Currency"
            options={["INR", "USD", "EUR", "GBP", "CAD", "AUD"]}
            {...bind("currency")}
          />
          <p class="hint">
            The top of a published range must meet your minimum in this currency and pay period. Jobs without
            published pay can appear as close matches.
          </p>
        </>
      )}
    </>
  );
}
export function BoardProgress({ progress, small = false }) {
  const { completed = 0, total, failed = 0 } = progress || {};
  return (
    <div class={"board-progress" + (small ? " compact-progress" : " loading")}>
      <div>
        <div class="split">
          <span>{total && completed === total ? "Matching roles" : "Checking job sources"}</span>
          {total ? (
            <span aria-hidden="true">
              {completed} / {total}
            </span>
          ) : (
            <LoaderCircle class="spin" />
          )}
        </div>
        {total > 0 && <progress aria-label="Job sources checked" value={completed} max={total} />}
        {failed > 0 && <small>{plural(failed, "board")} unavailable</small>}
      </div>
    </div>
  );
}

export function Sources({ value: q, set, allowed }) {
  const selected = q.sources || initialPrefs.sources;
  const [custom, edit] = useState(false);
  const [added, update] = useState(() => selected.filter((s) => !Object.hasOwn(boards, s)));
  const [term, search] = useState("");
  const [note, info] = useState("");
  const available = allowed || [...new Set([...initialPrefs.sources, ...added, ...selected])];
  const visible = available.filter((key) =>
    normalized([boards[key], key.includes(":") ? key : "greenhouse:" + key].join(" ")).includes(
      normalized(term),
    ),
  );
  const filtered = visible.length !== available.length;
  const choose = (sources) => set({ ...q, sources: [...new Set(sources)] });
  return (
    <div class="stack compact">
      <fieldset class="sources">
        <legend>Job sources</legend>
        {available.length > 7 && (
          <Field
            label="Find a company or platform"
            info={selected.length + " selected"}
            placeholder="e.g. Paytm or Lever"
            icon={Search}
            type="search"
            value={term}
            onValue={search}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.preventDefault();
            }}
          />
        )}
        <section class="board-actions">
          <button
            type="button"
            class="text-link"
            disabled={!visible.length}
            onClick={() => choose([...selected, ...visible])}
          >
            {filtered ? "Select matches" : "Select all"}
          </button>
          <button
            type="button"
            class="text-link"
            disabled={!visible.length}
            onClick={() => choose(selected.filter((key) => !visible.includes(key)))}
          >
            {filtered ? "Clear matches" : "Deselect all"}
          </button>
        </section>
        {visible.length ? (
          <div class="board-list">
            {visible.map((key) => (
              <CheckField
                key={key}
                checked={selected.includes(key)}
                onChange={(on) => choose(on ? [...selected, key] : selected.filter((s) => s !== key))}
              >
                {boards[key] || key}
              </CheckField>
            ))}
          </div>
        ) : (
          <p class="hint">No matching sources.</p>
        )}
      </fieldset>
      {!allowed && (
        <button type="button" class="text-link" onClick={() => edit(true)}>
          Add another board <ArrowUpRight />
        </button>
      )}
      {note && (
        <p class="hint" role="status">
          {note}
        </p>
      )}
      {custom && (
        <AddBoard
          close={() => edit(false)}
          selected={selected}
          add={({ key, total }) => {
            update((prev) => [...new Set([...prev, key])]);
            choose([...selected, key]);
            search("");
            edit(false);
            info(
              (boards[key] || key) +
                " · " +
                plural(total, "public opening") +
                ". Save preferences to keep this board.",
            );
          }}
        />
      )}
    </div>
  );
}

function AddBoard({ selected, close, add }) {
  const [text, edit] = useState("");
  const [error, fail] = useState("");
  const [checking, busy] = useState(false);
  async function verify() {
    if (checking) return;
    const key = boardFromInput(text);
    if (!key) return fail("Use a supported careers page, job link or board ID.");
    if (selected.includes(key)) return fail("This board is already selected.");
    if (selected.length >= maxBoards)
      return fail("Choose up to " + maxBoards + " boards. Deselect one first.");
    busy(true);
    try {
      const result = await api("board", { key });
      add({ key, total: result.total });
    } catch (e) {
      fail(e.message);
    } finally {
      busy(false);
    }
  }
  return (
    <Modal title="Add a company board" close={close} locked={checking}>
      <div class="stack">
        <p class="hint">
          Paste a careers link from Greenhouse, Lever, Ashby, Workable, SmartRecruiters or Recruitee.
        </p>
        <Field
          label="Board link or ID"
          placeholder="https://jobs.lever.co/company"
          data-focus
          icon={Link2}
          value={text}
          disabled={checking}
          maxLength={1400}
          onValue={(v) => {
            edit(v);
            fail("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              verify();
            }
          }}
        />
        <ErrorText>{error}</ErrorText>
        <div class="actions">
          <Button kind="outline" onClick={close} disabled={checking}>
            Cancel
          </Button>
          <Button arrow onClick={verify} disabled={!text.trim()} busy={checking}>
            Check and add
          </Button>
        </div>
      </div>
    </Modal>
  );
}
