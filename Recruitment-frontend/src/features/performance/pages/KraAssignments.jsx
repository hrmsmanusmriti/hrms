import { UserCheck } from "lucide-react";

import PlaceholderPage from "../components/PlaceholderPage";

function KraAssignments() {
  return (
    <PlaceholderPage
      icon={UserCheck}
      title="KRA Assignments"
      description="Assign KRA templates to employees and managers and monitor assigned tasks."
      summary="This page will let HR assign a KRA template to employees and managers, then follow the progress of every assigned task."
      planned={[
        "Assign templates to employees and managers",
        "Monitor assigned KRA tasks",
        "Track assignment completion status",
      ]}
    />
  );
}

export default KraAssignments;
