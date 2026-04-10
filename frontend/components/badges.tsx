const statusColors: Record<string, string> = {
  pending: "bg-gray-100 text-gray-700",
  building: "bg-blue-100 text-blue-700",
  deploying: "bg-yellow-100 text-yellow-700",
  deployed: "bg-green-100 text-green-700",
  failed: "bg-red-100 text-red-700",
  awaiting_approval: "bg-orange-100 text-orange-700",
  approved: "bg-emerald-100 text-emerald-700",
  rejected: "bg-red-100 text-red-700",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`px-2 py-1 rounded-full text-xs font-medium ${statusColors[status] || "bg-gray-100 text-gray-700"}`}>
      {status.replace("_", " ")}
    </span>
  );
}

const envColors: Record<string, string> = {
  dev: "bg-blue-500",
  qa: "bg-yellow-500",
  staging: "bg-purple-500",
  production: "bg-red-500",
};

export function EnvBadge({ env }: { env: string }) {
  return (
    <span className={`px-2 py-1 rounded text-xs font-bold text-white ${envColors[env] || "bg-gray-500"}`}>
      {env.toUpperCase()}
    </span>
  );
}
