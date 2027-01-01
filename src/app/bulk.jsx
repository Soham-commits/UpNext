import { useState } from "preact/hooks";
import { Zap } from "lucide-preact";
import { Button, CheckField, ErrorText, Modal, useApp } from "./parts.jsx";
import { api } from "./client.js";
import { plural } from "./domain.js";
import { handsFree, portalTarget } from "./portal.js";
import { batchCount, batchLine, newestBatch, stuckTasks } from "./pending.js";

const most = 30;
// Exact matches with a form UpNext can send, the easiest ones first. Close
// matches stay a choice for one card at a time.
export const sendable = (jobs, near = {}) =>
  jobs
    .filter((job) => job.receipt && portalTarget(job) && !near[job.id])
    .sort((a, b) => handsFree(b) - handsFree(a))
    .slice(0, most);

export function ApplyAll({ jobs }) {
  const { data, feed, guest, saving } = useApp();
  const [list, show] = useState(null);
  const ready = sendable(jobs, feed?.near);
  if (guest || data.automation?.mode !== "submit" || (!list && ready.length < 2)) return null;
  return (
    <>
      <Button kind="outline" className="apply-all" icon={Zap} disabled={saving} onClick={() => show(ready)}>
        Apply to all ({ready.length})
      </Button>
      {list && <ConfirmAll jobs={list} close={() => show(null)} />}
    </>
  );
}

// The exact list, so nothing is sent that wasn't on screen.
function ConfirmAll({ jobs, close }) {
  const { data, documents, mutate, saving, toast, q, dialogError } = useApp();
  const [left, leave] = useState([]);
  const chosen = jobs.filter((job) => !left.includes(job.id));
  const resume = documents.find((d) => d.id === data.automation?.document);
  async function send() {
    let skipped = [];
    const ok = await mutate(async (user) => {
      const { skipped: out, ...next } = await api("applications/batch", {
        ...{ jobs: chosen, query: q, version: user.version, compact: innerWidth < 780 },
        ...{ mode: "submit", document: data.automation.document, confirm: true },
      });
      skipped = out;
      return next;
    });
    if (!ok) return;
    close();
    const count = chosen.length - skipped.length;
    toast(
      (count ? "Applying to " + plural(count, "job") + "." : "None of these could start.") +
        (skipped.length ? " " + skipped.length + " left out: " + skipped[0].reason : ""),
      !count,
    );
  }
  return (
    <Modal
      title={"Apply to " + plural(chosen.length, "job")}
      close={close}
      locked={saving}
      className="apply-list"
    >
      <form
        class="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (chosen.length) send();
        }}
      >
        <p class="muted">
          UpNext fills and submits each one with {resume ? resume.name : "no résumé attached"}. Untick any
          you don’t want.
        </p>
        <div class="apply-rows" role="group" aria-label="Jobs to apply to">
          {jobs.map((job) => (
            <CheckField
              key={job.id}
              checked={!left.includes(job.id)}
              onChange={(on) => leave((ids) => (on ? ids.filter((id) => id !== job.id) : [...ids, job.id]))}
            >
              <strong>{job.title}</strong>
              <small>{[job.company, job.location].filter(Boolean).join(" · ")}</small>
            </CheckField>
          ))}
        </div>
        <ErrorText>{dialogError}</ErrorText>
        <div class="takeover-actions">
          <Button type="submit" arrow busy={saving} disabled={!chosen.length}>
            Apply to {plural(chosen.length, "job")}
          </Button>
          <Button kind="outline" onClick={close} disabled={saving}>
            Cancel
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// How the newest list is going, while it matters.
export function BatchProgress() {
  const app = useApp();
  const { user, data, open, mutate, saving, guest } = app;
  const batch = !guest && newestBatch(data, user.tasks);
  if (!batch) return null;
  const count = batchCount(data, user.tasks, batch);
  const recent = Date.now() - parseInt(batch) < 60 * 60_000;
  if (!count.sending && !count.need && !recent) return null;
  const queued = user.tasks.filter((t) => t.batch === batch && t.status === "queued");
  const stop = async () => {
    for (const { job, task } of queued)
      await mutate(async () => {
        try {
          return await api("applications/cancel", { jobId: job, task });
        } catch (e) {
          // This one started in the meantime. Leave it to finish.
          if (e.status === 409) return null;
          throw e;
        }
      });
  };
  return (
    <div class="batch-progress">
      <span role="status">{batchLine(count)}</span>
      {count.need > 0 && stuckTasks(app).length > 0 && (
        <button type="button" class="text-link" onClick={() => open({ kind: "questions" })}>
          Answer
        </button>
      )}
      {queued.length > 0 && (
        <button type="button" class="text-link" disabled={saving} onClick={stop}>
          Stop the rest
        </button>
      )}
    </div>
  );
}
