import { FileBarChart } from "lucide-react";

import PlaceholderPage from "../components/PlaceholderPage";

function PerformanceReports() {
  return (
    <PlaceholderPage
      icon={FileBarChart}
      title="Performance Reports"
      description="View performance analytics and reports."
      summary="Performance reports will provide analytics across departments and teams, with summaries that can be shared with leadership."
      planned={[
        "Performance analytics and trends",
        "Department and team comparisons",
        "Exportable report summaries",
      ]}
    />
  );
}

export default PerformanceReports;
