import { Users } from "lucide-react";

import PlaceholderPage from "../components/PlaceholderPage";

function EmployeePerformance() {
  return (
    <PlaceholderPage
      icon={Users}
      title="Employee Performance"
      description="View individual employee performance and progress."
      summary="This page will give HR and managers a per-employee view of assigned KRAs, scores and progress over time."
      planned={[
        "Individual performance profiles",
        "Progress against assigned KRAs",
        "Trend and comparison views",
      ]}
    />
  );
}

export default EmployeePerformance;
