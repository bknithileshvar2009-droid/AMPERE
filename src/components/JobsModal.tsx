import React, { useState } from 'react';
import { Briefcase, CheckCircle2, Clock, MapPin, Navigation, X } from 'lucide-react';
import { formatInr, JOBS_CATALOG } from '../game/lifeSimData';
import { ActiveJobState, CompletedJobRecord, JobDef } from '../game/types';

interface JobsModalProps {
  activeJob: ActiveJobState | null;
  completedHistory: CompletedJobRecord[];
  jobCooldowns: Record<string, number>;
  jobsCompletedCount: number;
  onAcceptJob: (jobId: string) => void;
  onCancelJob: () => void;
  onCompleteJob: () => void;
  onRouteToJob: (job: JobDef) => void;
  onClose: () => void;
}

export function JobsModal({
  activeJob,
  completedHistory,
  jobCooldowns,
  jobsCompletedCount,
  onAcceptJob,
  onCancelJob,
  onCompleteJob,
  onRouteToJob,
  onClose,
}: JobsModalProps) {
  const [tab, setTab] = useState<'available' | 'history'>('available');
  const nowMs = Date.now();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(4, 8, 16, 0.75)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-xl max-h-[84vh] flex flex-col rounded-2xl border border-teal-400/45 text-slate-100 shadow-2xl overflow-hidden"
        style={{ backgroundColor: 'rgba(10, 16, 26, 0.96)' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-500/20 border border-teal-400/40">
              <Briefcase className="h-4.5 w-4.5 text-teal-300" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-white leading-tight">
                AMPERE Jobs &amp; Missions
              </h2>
              <p className="text-[11px] text-slate-400">
                {jobsCompletedCount} completed · {JOBS_CATALOG.length} contracts available
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label="Close jobs menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Active Job Banner */}
        {activeJob && (
          <div className="mx-4 mt-3 rounded-xl border border-teal-400/50 bg-teal-500/15 p-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-teal-300">
                  Active · {activeJob.stage === 'pickup' ? 'Go to Pickup' : 'Deliver to Destination'}
                </div>
                <div className="text-sm font-bold text-white">{activeJob.job.title}</div>
                <div className="text-[11px] text-slate-300 flex items-center gap-2 mt-0.5">
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3 w-3 text-amber-300" />
                    {activeJob.stage === 'pickup'
                      ? activeJob.job.pickupName
                      : activeJob.job.dropoffName}{' '}
                    ({activeJob.distanceM}m)
                  </span>
                  <span className="flex items-center gap-1 text-amber-200 tabular-nums">
                    <Clock className="h-3 w-3" />
                    {Math.ceil(activeJob.timeLeftSec)}s
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {activeJob.atDestination && (
                  <button
                    type="button"
                    onClick={onCompleteJob}
                    className="rounded-lg bg-emerald-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-300 cursor-pointer"
                  >
                    {activeJob.stage === 'pickup' ? 'Confirm Pickup' : 'Complete & Collect ₹'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onCancelJob}
                  className="rounded-lg border border-rose-400/50 bg-rose-500/20 px-2.5 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/30 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-2 px-4 pt-3 pb-2 border-b border-white/10">
          <button
            type="button"
            onClick={() => setTab('available')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
              tab === 'available'
                ? 'bg-teal-500/25 text-teal-200 border border-teal-400/50'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Available Jobs ({JOBS_CATALOG.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
              tab === 'history'
                ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/50'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Completed History ({completedHistory.length})
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {tab === 'available' ? (
            JOBS_CATALOG.map((job) => {
              const unlockMs = jobCooldowns[job.id] ?? 0;
              const cdSec = Math.max(0, Math.ceil((unlockMs - nowMs) / 1000));
              const isCurrent = activeJob?.job.id === job.id;
              return (
                <div
                  key={job.id}
                  className="rounded-xl border border-white/12 bg-white/5 p-3 flex flex-col gap-2"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white">{job.title}</span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                            job.category === 'legal'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : job.category === 'risky'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-rose-500/20 text-rose-300'
                          }`}
                        >
                          {job.category}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {job.providerName ?? 'City Dispatcher'} · {job.pickupName} →{' '}
                        {job.dropoffName}
                      </div>
                      <p className="text-[11px] text-slate-300 mt-1">{job.description}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-display text-sm font-bold text-emerald-300">
                        {formatInr(job.payInr)}
                      </div>
                      <div className="text-[10px] text-amber-200/90">
                        +{formatInr(job.tipBonusInr)} tip
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        onRouteToJob(job);
                        onClose();
                      }}
                      className="flex items-center gap-1 rounded-lg border border-sky-400/40 bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25 cursor-pointer"
                    >
                      <Navigation className="h-3 w-3" />
                      GPS Route
                    </button>
                    {isCurrent ? (
                      <span className="rounded-lg bg-teal-500/20 px-3 py-1.5 text-[11px] font-bold text-teal-200">
                        Active
                      </span>
                    ) : cdSec > 0 ? (
                      <span className="rounded-lg bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-slate-400 tabular-nums">
                        Cooldown {cdSec}s
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={Boolean(activeJob)}
                        onClick={() => {
                          onAcceptJob(job.id);
                          onClose();
                        }}
                        className={`rounded-lg px-3.5 py-1.5 text-[11px] font-bold cursor-pointer ${
                          activeJob
                            ? 'bg-slate-700/60 text-slate-400 cursor-not-allowed'
                            : 'bg-teal-400 text-slate-950 hover:bg-teal-300'
                        }`}
                      >
                        Accept Job
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          ) : completedHistory.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              No completed jobs yet. Accept a contract from the Available Jobs tab!
            </div>
          ) : (
            completedHistory.map((rec) => (
              <div
                key={rec.runId}
                className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 p-3 flex items-center justify-between"
              >
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4.5 w-4.5 text-emerald-300 shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-white">{rec.title}</div>
                    <div className="text-[10px] text-slate-400">
                      {new Date(rec.completedAtMs).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-display text-xs font-bold text-emerald-300">
                    +{formatInr(rec.payInr + rec.tipInr)}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Base {formatInr(rec.payInr)} · Tip {formatInr(rec.tipInr)}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
