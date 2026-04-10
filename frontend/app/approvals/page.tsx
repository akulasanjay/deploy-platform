"use client";
import { useEffect, useState } from "react";
import { getApps, getDeployments, approve, App, Deployment } from "@/lib/api";
import { EnvBadge, StatusBadge } from "@/components/badges";

interface PendingItem {
  app: App;
  deployment: Deployment;
}

export default function Approvals() {
  const [pending, setPending] = useState<PendingItem[]>([]);
  const [approverName, setApproverName] = useState("");
  const [message, setMessage] = useState({ text: "", type: "" });
  const [loading, setLoading] = useState(true);

  async function load() {
    const { data: apps } = await getApps();
    const items: PendingItem[] = [];
    for (const app of apps) {
      const { data: deps } = await getDeployments(app.id);
      const awaiting = deps.filter((d) => d.status === "awaiting_approval");
      for (const dep of awaiting) {
        items.push({ app, deployment: dep });
      }
    }
    setPending(items);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function handleAction(appId: number, approved: boolean) {
    if (!approverName.trim()) {
      setMessage({ text: "Enter your name first", type: "error" });
      return;
    }
    try {
      await approve(appId, { approved_by: approverName, approved });
      setMessage({ text: approved ? "Approved!" : "Rejected", type: "success" });
      load();
    } catch (err: any) {
      setMessage({ text: err.response?.data?.detail || "Failed", type: "error" });
    }
  }

  if (loading) return <p className="text-gray-500">Loading...</p>;

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-6">Pending Approvals</h1>

      {message.text && (
        <div className={`p-3 rounded-lg text-sm mb-4 ${message.type === "success" ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
          {message.text}
        </div>
      )}

      <div className="mb-4">
        <label className="block text-sm text-gray-500 mb-1">Your Name (for approval records)</label>
        <input
          type="text"
          value={approverName}
          onChange={(e) => setApproverName(e.target.value)}
          placeholder="e.g. qa-lead"
          className="border rounded px-3 py-2 text-sm w-64"
        />
      </div>

      {pending.length === 0 ? (
        <div className="bg-white rounded-lg border p-12 text-center">
          <p className="text-gray-400">✅ No deployments awaiting approval.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {pending.map((item) => (
            <div key={item.deployment.id} className="bg-white rounded-lg border p-4 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <a href={`/apps/${item.app.id}`} className="font-medium text-blue-600 hover:underline">
                  {item.app.name}
                </a>
                <EnvBadge env={item.deployment.environment} />
                <span className="text-sm font-mono">{item.deployment.version}</span>
                <StatusBadge status={item.deployment.status} />
                <span className="text-xs text-gray-400">
                  {new Date(item.deployment.created_at).toLocaleString()}
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => handleAction(item.app.id, true)}
                  className="bg-green-600 text-white px-3 py-1.5 rounded text-sm font-medium hover:bg-green-700"
                >
                  ✅ Approve
                </button>
                <button
                  onClick={() => handleAction(item.app.id, false)}
                  className="bg-red-600 text-white px-3 py-1.5 rounded text-sm font-medium hover:bg-red-700"
                >
                  ❌ Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
