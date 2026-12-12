import Head from "next/head";
import { useEffect, useRef, useState } from "react";
import { UploadCloud, RefreshCw, ScrollText } from "lucide-react";
import AdminShell from "@/components/AdminShell";
import { requireStaffForTab, getAdminJson } from "@/lib/staffAuth";

const STATUS_CHIP = { queued: "chip-unknown", running: "chip-low", succeeded: "chip-success", failed: "chip-danger" };
const JOB_LABEL = { ocs_import: "Catalogue import", competitor_pricing: "Competitor pricing sync" };

function summaryText(job) {
  if (!job.summary) return job.status === "failed" ? "See error log" : "—";
  if (job.job_type === "ocs_import") {
    const s = job.summary;
    return `${s.master} active, ${s.delisted} delisted, ${s.priced_internal_only} priced (in ${s.duration_seconds.toFixed(1)}s)`;
  }
  const s = job.summary;
  return `${s.agco_stores} AGCO stores, ${s.bbfyb_stores} competitor stores, ${s.matched} matched / ${s.unmatched} unmatched`;
}

// One job type's toggle + interval input, with its own local draft state
// so typing a new interval doesn't save on every keystroke - only on
// toggling the switch or clicking Save.
function AutoRunRow({ jobType, label, value, saving, onSave }) {
  const [draftHours, setDraftHours] = useState(value.interval_hours ?? "");

  useEffect(() => {
    setDraftHours(value.interval_hours ?? "");
  }, [value.interval_hours]);

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 700, minWidth: 210 }}>
        <input
          type="checkbox"
          checked={value.enabled}
          onChange={(e) => {
            const enabled = e.target.checked;
            if (enabled && !draftHours) return; // needs an interval first - see the number input below
            onSave({ enabled, interval_hours: enabled ? Number(draftHours) : null });
          }}
        />
        {label}
      </label>
      <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: "var(--dark-gray)" }}>
        <span>every</span>
        <input
          type="number"
          min="1"
          step="1"
          className="input"
          style={{ width: 70 }}
          value={draftHours}
          onChange={(e) => setDraftHours(e.target.value)}
          disabled={saving}
        />
        <span>hours</span>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={saving || !draftHours}
          onClick={() => onSave({ enabled: true, interval_hours: Number(draftHours) })}
        >
          {saving ? "Saving…" : "Save"}
        </button>
      </div>
      {value.enabled && <span style={{ fontSize: 11.5, color: "var(--teal-700)", fontWeight: 700 }}>Auto-run on</span>}
    </div>
  );
}

export default function AdminScrapingPage({ staff, jobs: initialJobs, schedule: initialSchedule }) {
  const [jobs, setJobs] = useState(initialJobs);
  const [schedule, setSchedule] = useState(initialSchedule);
  const [scheduleError, setScheduleError] = useState(null);
  const [savingSchedule, setSavingSchedule] = useState(null);
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);
  const pollRef = useRef(null);

  const hasActiveJob = jobs.some((j) => j.status === "queued" || j.status === "running");

  async function refreshJobs() {
    const res = await fetch("/api/admin/scraping/jobs");
    if (res.ok) setJobs((await res.json()).items);
  }

  useEffect(() => {
    if (hasActiveJob && !pollRef.current) {
      pollRef.current = setInterval(refreshJobs, 4000);
    }
    if (!hasActiveJob && pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasActiveJob]);

  async function triggerJob(jobType) {
    setError(null);
    const res = await fetch("/api/admin/scraping/jobs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ job_type: jobType }),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.detail || "Couldn't start that job.");
      return;
    }
    refreshJobs();
  }

  function scheduleFor(jobType) {
    return schedule.find((s) => s.job_type === jobType) || { job_type: jobType, enabled: false, interval_hours: null };
  }

  async function saveSchedule(jobType, { enabled, interval_hours }) {
    setScheduleError(null);
    setSavingSchedule(jobType);
    const res = await fetch(`/api/admin/scraping/schedule/${jobType}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ enabled, interval_hours }),
    });
    setSavingSchedule(null);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setScheduleError(body.detail || "Couldn't save that schedule.");
      return;
    }
    const saved = await res.json();
    setSchedule((prev) => prev.map((s) => (s.job_type === jobType ? saved : s)));
  }

  async function uploadFile(e) {
    e.preventDefault();
    const file = fileInputRef.current?.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    const form = new FormData();
    form.append("file", file);
    const res = await fetch("/api/admin/scraping/upload", { method: "POST", body: form });
    setUploading(false);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.detail || "Couldn't upload that file.");
      return;
    }
    fileInputRef.current.value = "";
    refreshJobs();
  }

  return (
    <AdminShell staff={staff}>
      <Head>
        <title>Scraping controls | MontKailash Admin</title>
      </Head>
      <h1 style={{ fontSize: 22, fontWeight: 800, margin: "0 0 18px" }}>Scraping controls</h1>

      <div className="grid-2-col" style={{ gap: 20, marginBottom: 24 }}>
        <div className="card card-pad">
          <h3 style={{ margin: "0 0 6px" }}>Upload catalogue sheet</h3>
          <p style={{ fontSize: 12.5, color: "var(--dark-gray)", margin: "0 0 14px" }}>
              Upload a new OCS master catalogue .xlsx. It&apos;s saved to the import folder and the catalogue import runs
            automatically right after, refreshing prices, descriptions and product images from the new sheet.
          </p>
          <form onSubmit={uploadFile} style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <input ref={fileInputRef} type="file" accept=".xlsx" className="input" style={{ maxWidth: 260 }} disabled={hasActiveJob || uploading} />
            <button type="submit" disabled={hasActiveJob || uploading} className="btn btn-primary btn-sm">
              <UploadCloud size={14} strokeWidth={2.25} />
              {uploading ? "Uploading…" : "Upload & import"}
            </button>
          </form>
        </div>

        <div className="card card-pad">
          <h3 style={{ margin: "0 0 6px" }}>Run a job now</h3>
          <p style={{ fontSize: 12.5, color: "var(--dark-gray)", margin: "0 0 14px" }}>
            Competitor pricing scrapes a real external site city-by-city and can take several minutes. Avoid running
            it more often than needed.
          </p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <button type="button" disabled={hasActiveJob} onClick={() => triggerJob("ocs_import")} className="btn btn-secondary btn-sm">
              <RefreshCw size={14} strokeWidth={2.25} />
              Run catalogue import
            </button>
            <button type="button" disabled={hasActiveJob} onClick={() => triggerJob("competitor_pricing")} className="btn btn-secondary btn-sm">
              <RefreshCw size={14} strokeWidth={2.25} />
              Run competitor pricing sync
            </button>
          </div>
        </div>
      </div>

      <div className="card card-pad" style={{ marginBottom: 24 }}>
        <h3 style={{ margin: "0 0 6px" }}>Auto-run schedule</h3>
        <p style={{ fontSize: 12.5, color: "var(--dark-gray)", margin: "0 0 14px" }}>
          Have a job run on its own every set number of hours, instead of needing someone to click “Run job now” or
          upload a sheet each time. Auto-run still respects the same one-job-at-a-time rule as manual runs.
        </p>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {Object.keys(JOB_LABEL).map((jobType) => (
            <AutoRunRow
              key={jobType}
              jobType={jobType}
              label={JOB_LABEL[jobType]}
              value={scheduleFor(jobType)}
              saving={savingSchedule === jobType}
              onSave={(next) => saveSchedule(jobType, next)}
            />
          ))}
        </div>
        {scheduleError && <div style={{ fontSize: 12.5, color: "var(--red)", fontWeight: 600, marginTop: 12 }}>{scheduleError}</div>}
      </div>

      {error && <div style={{ fontSize: 12.5, color: "var(--red)", fontWeight: 600, marginBottom: 14 }}>{error}</div>}
      {hasActiveJob && (
        <div style={{ fontSize: 12.5, color: "var(--teal-700)", fontWeight: 600, marginBottom: 14 }}>
          A job is currently running. This list refreshes automatically.
        </div>
      )}

      <h2 style={{ fontSize: 16, fontWeight: 800, margin: "0 0 10px" }}>Job history</h2>
      {jobs.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">
            <ScrollText size={22} strokeWidth={2} />
          </div>
          No scraping jobs have run yet.
        </div>
      ) : (
        <div className="table-wrap table-wrap-scroll">
          <table className="mk-table">
            <thead>
              <tr>
                <th>Job</th>
                <th>Status</th>
                <th>Triggered by</th>
                <th>Source file</th>
                <th>Result</th>
                <th>Started</th>
              </tr>
            </thead>
            <tbody>
              {jobs.map((job) => (
                <tr key={job.id}>
                  <td style={{ fontWeight: 700 }}>{JOB_LABEL[job.job_type] || job.job_type}</td>
                  <td>
                    <span className={`chip ${STATUS_CHIP[job.status] || "chip-unknown"}`}>{job.status}</span>
                  </td>
                  <td style={{ color: "var(--dark-gray)" }}>{job.triggered_by}</td>
                  <td style={{ color: "var(--muted-gray)" }}>{job.source_file || "—"}</td>
                  <td style={{ color: "var(--dark-gray)" }} title={job.status === "failed" ? job.stderr || "" : ""}>
                    {summaryText(job)}
                  </td>
                  <td style={{ color: "var(--muted-gray)" }}>{job.started_at ? new Date(job.started_at).toLocaleString() : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}

export async function getServerSideProps({ req }) {
  const guard = await requireStaffForTab(req, "scraping");
  if (guard.redirect) return guard;

  const [jobsData, scheduleData] = await Promise.all([
    getAdminJson("/admin/scraping/jobs", req),
    getAdminJson("/admin/scraping/schedule", req),
  ]);
  return { props: { staff: guard.staff, jobs: jobsData?.items ?? [], schedule: scheduleData?.items ?? [] } };
}
