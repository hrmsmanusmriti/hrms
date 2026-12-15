import { LayoutDashboard } from "lucide-react";

import PlaceholderPage from "../components/PlaceholderPage";

function PerformanceDashboardPage() {
  return (
    <PlaceholderPage
      icon={LayoutDashboard}
      title="Performance Dashboard"
      description="Overview of employee performance and performance management activities."
      summary="Once enabled, this dashboard will bring together performance scores, review progress and team-level insights in one place."
      planned={[
        "Live performance overview",
        "KRA and goal completion tracking",
        "Alerts for pending evaluations and reviews",
      ]}
    />
  );
}

export default PerformanceDashboardPage;
