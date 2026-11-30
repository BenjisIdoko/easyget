// The whole admin reads the staff session, so it renders per request instead of from a static shell.
export const instant = false;

export default function DashboardPage() {
  return <h1 className="font-display text-2xl font-semibold">Dashboard</h1>;
}
