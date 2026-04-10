"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { getApp, getDeployments, deploy, promote, approve, rollback, App, Deployment } from "@/lib/api";
import { EnvBadge, StatusBadge } from "@/components/badges";

const ENVS = ["dev", "qa", "staging", "production"] as const;
const PROMOTION_MAP: Record<string, string> = { dev: "qa", qa: "staging" };

export default function AppDetail() {
  const { id } = useParams();
  const appId = Number(id);
  const [app, setApp] = useState<App | null>(null);
  const [deployments, setDeployments] = useState<Deployment[]>([]);
  const [deployForm, setDeployForm] = useState({ environment: "dev", version: "" });
  const [approverName, setApproverName] = useState("");
  const [rollbackReason, setRollbackReason] = useState("");
  const [message, setMessage] = useState({ text: "", type: "" });
  const [loading, setLoading] = useState(true);

  async function reload() {
    const [appRes, depRes] = await Promise.all([getApp(appId), getDeployments(appId)]);
    setApp(appRes.data);
    setDeployments(depRes.data);
  }

  useEffect(() => {
    reload().finally(() => setLoading(false));
  }, [appId]);

  function showMsg(text: string, type: "success" | "error") {
    setMessage({ text, type });
    setTimeout(() => setMessage({ text: "", type: "" }), 4000);
  }

  async function handleDeploy(e: React.FormEvent) {
    e.preventDefault();
    try {
      await deploy(appId, deployForm);
      showMsg(`Deployed ${deployForm.version} to ${deployForm.environment}`, "success");
      reload();
    } catch (err: any) {
      showMsg(err.response?.data?.detail || "Deploy failed", "error");
    }
  }

  async function handlePromote(fromEnv: string, version: string) {
    try {
      await promote(appId, { from_environment: fromEnv, version });
      showMsg(`Promoted ${version} from ${fromEnv} to ${PROMOTION_MAP[fromEnv]}`, "success");
      reload();
    } catch (err: any) {
      showMsg(err.response?.data?.detail || "Promote failed", "error");
    }
  }

  async function handleApprove(approved: boolean) {
    if (!approverName.trim()) return showMsg("Enter approver name", "error");
    try {
      await approve(appId, { approved_by: approverName, approved });
      showMsg(approved ? "Approved" : "Rejected", "success");
      setApproverName("");
      reload();
    } catch (err: any) {
      showMsg(err.response?.data?.detail || "Approval failed", "error");
    }
  }

  async function handleRollback(env: string) {
    try {
      await rollback(appId, { environment: env, reason: rollbackReason || undefined });
      showMsg(`Rolled back ${env}`, "success");
      setRollbackReason("");
      reload();
    } catch (err: any) {
      showMsg(err.response?.data?.detail || "Rollback failed", "error");
    }
  }

  async function handleManualProductionDeploy(version: string) {
    try {
      await deploy(appId, { environment: "production", version });
      showMsg(`Deployed ${version} to production`, "success");
      reload();
    } catch (err: any) {
      showMsg(err.response?.data?.detail || "Production deploy failed", "error");
    }
  }

  if (loading) return <p className="text-gray-500">Loading...</p>;
  if (!app) return <p className="text-red-500">App not found</p>;

  const latestByEnv: Record<string, Deployment | undefined> = {};
  for (const env of ENVS) {
    latestByEnv[env] = deployments.find((d) => d.environment === env);
  }

  const pendingApproval = deployments.find((d) => d.status === "awaiting_approval");

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">{app.name}</h1>
        <p className="text-sm text-gray-500 mt-1">{app.repo_url} · {app.runtime}</p>
      </div>

      {/* Message */}
      {message.text && (
        <div className={`p-3 rounded-lg text-sm ${message.type === "success" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
          {message.text}
        </div>
      )}

      {/* Environment Pipeline */}
      <div className="bg-white rounded-lg border p-6">
        <h2 className="text-lg font-semibold mb-4">Deployment Pipeline</h2>
        <div className="flex items-center gap-2">
          {ENVS.map((env, i) => {
            const dep = latestByEnv[env];
            return (
              <div key={env} className="flex items-center gap-2">
                <div className="border rounded-lg p-4 min-w-[160px] text-center">
                  <EnvBadge env={env} />
                  {dep ? (
                    <div className="mt-2 space-y-1">
                      <p className="text-sm font-mono">{dep.version}</p>
                      <StatusBadge status={dep.status} />
                      {/* Promote button */}
                      {dep.status === "approved" && PROMOTION_MAP[env] && (
                        <button
                          onClick={() => handlePromote(env, dep.version)}
                          className="mt-2 block w-full text-xs bg-indigo-50 text-indigo-600 py-1 rounded hover:bg-indigo-100"
                        >
                          Promote to {PROMOTION_MAP[env].toUpperCase()}
                        </button>
                      )}
                      {/* Manual production deploy */}
                      {env === "staging" && dep.status === "approved" && (
                        <button
                          onClick={() => handleManualProductionDeploy(dep.version)}
                          className="mt-1 block w-full text-xs bg-red-50 text-red-600 py-1 rounded hover:bg-red-100 font-medium"
                        >
                          🚀 Deploy to PROD (manual)
                        </button>
                      )}
                      {/* Rollback (dev/qa only) */}
                      {(env === "dev" || env === "qa") && dep.status === "deployed" && (
                        <button
                          onClick={() => handleRollback(env)}
                          className="mt-1 block w-full text-xs bg-gray-50 text-gray-600 py-1 rounded hover:bg-gray-100"
                        >
                          ↩ Rollback
                        </button>
                      )}
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-gray-300">No deploys</p>
                  )}
                </div>
                {i < ENVS.length - 1 && <span className="text-gray-300 text-2xl">→</span>}
              </div>
            );
          })}
        </div>
      </div>

      {/* Approval Section */}
      {pendingApproval && (
        <div className="bg-orange-50 border border-orange-200 rounded-lg p-6">
          <h2 className="text-lg font-semibold text-orange-800 mb-2">⏳ Approval Required</h2>
          <p className="text-sm text-orange-700 mb-3">
            Version <span className="font-mono font-bold">{pendingApproval.version}</span> in{" "}
            <span className="font-bold">{pendingApproval.environment.toUpperCase()}</span> is awaiting approval.
          </p>
          <div className="flex items-center gap-3">
            <input
              type="text"
              placeholder="Your name"
              value={approverName}
              onChange={(e) => setApproverName(e.target.value)}
              className="border rounded px-3 py-2 text-sm w-48"
            />
            <button
              onClick={() => handleApprove(true)}
              className="bg-green-600 text-white px-4 py-2 rounded text-sm font-medium hover:bg-green-700"
            >
              ✅ Approve
            </button>
            <button
              onClick={() => handleApprove(false)}
              className="bg-red-600 text-white px-4 py-2 rounded text-sm font-medium hover:bg-red-700"
            >
              ❌ Reject
            </button>
          </div>
        </div>
      )}

      {/* Deploy Form */}
      <div className="bg-white rounded-lg border p-6">
        <h2 className="text-lg font-semibold mb-4">Deploy</h2>
        <form onSubmit={handleDeploy} className="flex items-end gap-3">
          <div>
            <label className="block text-xs text-gray-500 mb-1">Environment</label>
            <select
              value={deployForm.environment}
              onChange={(e) => setDeployForm({ ...deployForm, environment: e.target.value })}
              className="border rounded px-3 py-2 text-sm"
            >
              {ENVS.map((e) => (
                <option key={e} value={e}>{e.toUpperCase()}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Version</label>
            <input
              type="text"
              required
              placeholder="v1.0.0"
              value={deployForm.version}
              onChange={(e) => setDeployForm({ ...deployForm, version: e.target.value })}
              className="border rounded px-3 py-2 text-sm w-40"
            />
          </div>
          <button type="submit" className="bg-blue-600 text-white px-4 py-2 rounded text-sm font-medium hover:bg-blue-700">
            Deploy
          </button>
        </form>
      </div>

      {/* Deployment History */}
      <div className="bg-white rounded-lg border overflow-hidden">
        <div className="px-6 py-4 border-b">
          <h2 className="text-lg font-semibold">Deployment History</h2>
        </div>
        {deployments.length === 0 ? (
          <p className="p-6 text-gray-400 text-sm">No deployments yet.</p>
        ) : (
          <table className="w-full">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="text-left px-4 py-2 text-xs font-medium text-gray-500 uppercase">ID</th>
                <th className="text-left px-4 py-2 text-xs font-medium text-gray-500 uppercase">Environment</th>
                <th className="text-left px-4 py-2 text-xs font-medium text-gray-500 uppercase">Version</th>
                <th className="text-left px-4 py-2 text-xs font-medium text-gray-500 uppercase">Status</th>
                <th className="text-left px-4 py-2 text-xs font-medium text-gray-500 uppercase">Type</th>
                <th className="text-left px-4 py-2 text-xs font-medium text-gray-500 uppercase">Approved By</th>
                <th className="text-left px-4 py-2 text-xs font-medium text-gray-500 uppercase">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {deployments.map((d) => (
                <tr key={d.id} className="hover:bg-gray-50">
                  <td className="px-4 py-2 text-sm text-gray-500">#{d.id}</td>
                  <td className="px-4 py-2"><EnvBadge env={d.environment} /></td>
                  <td className="px-4 py-2 text-sm font-mono">{d.version}</td>
                  <td className="px-4 py-2"><StatusBadge status={d.status} /></td>
                  <td className="px-4 py-2 text-sm">
                    {d.is_rollback ? (
                      <span className="text-orange-600 font-medium">↩ Rollback</span>
                    ) : (
                      <span className="text-gray-400">Deploy</span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-sm text-gray-500">{d.approved_by || "—"}</td>
                  <td className="px-4 py-2 text-xs text-gray-400">{new Date(d.created_at).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
