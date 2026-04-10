"use client";
import { useEffect, useState } from "react";
import { getApps, getDeployments, App, Deployment } from "@/lib/api";
import { EnvBadge, StatusBadge } from "@/components/badges";

const ENVS = ["dev", "qa", "staging", "production"];

export default function Dashboard() {
  const [apps, setApps] = useState<App[]>([]);
  const [latestDeploys, setLatestDeploys] = useState<Record<number, Record<string, Deployment>>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const { data } = await getApps();
        setApps(data);
        const deployMap: Record<number, Record<string, Deployment>> = {};
        for (const app of data) {
          const { data: deps } = await getDeployments(app.id);
          deployMap[app.id] = {};
          for (const env of ENVS) {
            const latest = deps.find((d) => d.environment === env);
            if (latest) deployMap[app.id][env] = latest;
          }
        }
        setLatestDeploys(deployMap);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) return <p className="text-gray-500">Loading...</p>;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Applications</h1>
        <a
          href="/apps/new"
          className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700"
        >
          + Register App
        </a>
      </div>

      {apps.length === 0 ? (
        <div className="bg-white rounded-lg border p-12 text-center">
          <p className="text-gray-500 mb-4">No applications registered yet.</p>
          <a href="/apps/new" className="text-blue-600 hover:underline">Register your first app →</a>
        </div>
      ) : (
        <div className="bg-white rounded-lg border overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">App</th>
                <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase">Runtime</th>
                {ENVS.map((e) => (
                  <th key={e} className="text-center px-4 py-3 text-xs font-medium text-gray-500 uppercase">{e}</th>
                ))}
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {apps.map((app) => (
                <tr key={app.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <a href={`/apps/${app.id}`} className="font-medium text-blue-600 hover:underline">{app.name}</a>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-500">{app.runtime}</td>
                  {ENVS.map((env) => {
                    const dep = latestDeploys[app.id]?.[env];
                    return (
                      <td key={env} className="px-4 py-3 text-center">
                        {dep ? (
                          <div className="flex flex-col items-center gap-1">
                            <StatusBadge status={dep.status} />
                            <span className="text-xs text-gray-400">{dep.version}</span>
                          </div>
                        ) : (
                          <span className="text-xs text-gray-300">—</span>
                        )}
                      </td>
                    );
                  })}
                  <td className="px-4 py-3 text-right">
                    <a href={`/apps/${app.id}`} className="text-sm text-gray-400 hover:text-gray-600">View →</a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
