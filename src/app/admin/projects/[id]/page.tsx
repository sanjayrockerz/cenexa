"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ProjectEntity, formatPaise } from "@/types/admin";
import { getProjectById, updateProjectStatus } from "@/lib/data/projects";
import {
  FolderGit2,
  ArrowLeft,
  Calendar,
  Users,
  CheckCircle2,
  Clock,
  AlertCircle,
  Layers,
} from "lucide-react";

export default function ProjectDetailPage() {
  const params = useParams();
  const projectId = params?.id as string;

  const [project, setProject] = useState<ProjectEntity | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchProject = async () => {
    if (!projectId) return;
    const p = await getProjectById(projectId);
    setProject(p);
    setLoading(false);
  };

  useEffect(() => {
    fetchProject();
  }, [projectId]);

  const handleStatusUpdate = async (newStatus: ProjectEntity["status"]) => {
    if (!project) return;
    await updateProjectStatus(project.id, newStatus);
    await fetchProject();
  };

  if (loading) {
    return <div className="p-8 text-center text-xs text-slate-500">Loading project details...</div>;
  }

  if (!project) {
    return (
      <div className="p-8 text-center space-y-3">
        <AlertCircle size={32} className="text-rose-500 mx-auto" />
        <h2 className="text-lg font-bold text-slate-800">Project Not Found</h2>
        <Link
          href="/admin/projects"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#124BFF] text-white text-xs font-bold"
        >
          <ArrowLeft size={14} /> Back to Projects
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Navigation */}
      <div className="flex items-center justify-between">
        <Link
          href="/admin/projects"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#124BFF] transition-colors"
        >
          <ArrowLeft size={14} /> Back to Projects
        </Link>
        <span className="font-mono text-xs text-[#124BFF] font-bold bg-blue-50 px-2 py-0.5 rounded">
          {project.code}
        </span>
      </div>

      {/* Project Header */}
      <div className="p-6 bg-white rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0B1F40]">{project.name}</h1>
            <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
              project.status === "COMPLETED"
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-blue-50 text-[#124BFF] border border-blue-200"
            }`}>
              {project.status}
            </span>
          </div>
          <p className="text-xs text-slate-500 flex items-center gap-3">
            <span>Client: <strong>{project.customerName}</strong></span>
            <span>•</span>
            <span>Division: <strong>{project.businessDivision === "WEB_DEV" ? "Web Development" : "Digital Marketing"}</strong></span>
          </p>
        </div>

        <div className="text-right">
          <span className="text-[11px] text-slate-400 block font-medium">Agreed Contract Value</span>
          <span className="text-2xl font-extrabold text-[#0B1F40] tabular-nums">
            {formatPaise(project.agreedValuePaise)}
          </span>
          <p className="text-[10px] text-slate-400 mt-0.5">Sum of agreed rate items (not recognized revenue)</p>
        </div>
      </div>

      {/* Main Grid: Services, Milestones, Team */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Assigned Services & Description */}
        <div className="lg:col-span-2 space-y-6">
          <div className="p-5 bg-white rounded-xl border border-slate-200 space-y-3">
            <h3 className="font-bold text-xs uppercase tracking-wider text-[#0B1F40]">
              Contracted Service Items (Snapshot Rates)
            </h3>
            <div className="divide-y divide-slate-100">
              {project.services.map((s) => (
                <div key={s.id || s.serviceId} className="py-3 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-slate-800">{s.serviceName}</p>
                    <span className="text-[11px] text-slate-400 capitalize">
                      Timeline: {s.billingTimeline.replace("_", " ").toLowerCase()} • Qty: {s.quantity}
                    </span>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-slate-900 tabular-nums">{formatPaise(s.subtotalPaise)}</p>
                    <span className="text-[10px] text-slate-400">@{formatPaise(s.agreedRatePaise)}/unit</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="p-5 bg-white rounded-xl border border-slate-200 space-y-3">
            <h3 className="font-bold text-xs uppercase tracking-wider text-[#0B1F40]">
              Project Scope &amp; Deliverables
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">{project.description}</p>
            {project.notes && (
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 text-xs text-slate-500">
                <strong>Notes:</strong> {project.notes}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Milestones & Team */}
        <div className="space-y-6">
          {/* Milestones Card */}
          <div className="p-5 bg-white rounded-xl border border-slate-200 space-y-3">
            <h3 className="font-bold text-xs uppercase tracking-wider text-[#0B1F40]">
              Milestones
            </h3>
            <div className="space-y-2.5">
              {project.milestones.map((m) => (
                <div key={m.id} className="p-2.5 rounded-lg border border-slate-100 bg-slate-50/50 flex items-start justify-between text-xs">
                  <div>
                    <p className="font-semibold text-slate-800">{m.title}</p>
                    <span className="text-[11px] text-slate-400">Target: {m.targetDate}</span>
                  </div>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                    m.status === "COMPLETED" ? "bg-emerald-50 text-emerald-700" : "bg-blue-50 text-blue-700"
                  }`}>
                    {m.status}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Assigned Workers */}
          <div className="p-5 bg-white rounded-xl border border-slate-200 space-y-3">
            <h3 className="font-bold text-xs uppercase tracking-wider text-[#0B1F40]">
              Assigned Engineers
            </h3>
            <div className="space-y-2 text-xs">
              {project.assignedWorkers.map((w) => (
                <div key={w.workerId} className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-100">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-blue-100 text-[#124BFF] font-bold text-xs flex items-center justify-center">
                      {w.workerName.charAt(0)}
                    </div>
                    <div>
                      <p className="font-semibold text-slate-800">{w.workerName}</p>
                      <span className="text-[10px] text-slate-400">{w.role}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
