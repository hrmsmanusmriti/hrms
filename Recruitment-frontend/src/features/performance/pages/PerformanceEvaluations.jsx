import { Target } from "lucide-react";

import PlaceholderPage from "../components/PlaceholderPage";

function PerformanceEvaluations() {
  return (
    <PlaceholderPage
      icon={Target}
      title="Performance Evaluations"
      description="Evaluate employee achievements against assigned KRAs."
      summary="Evaluations will let managers score employee achievements against each assigned KRA and record supporting comments."
      planned={[
        "Score achievements against assigned KRAs",
        "Record self and manager ratings",
        "Capture evaluation notes and evidence",
      ]}
    />
  );
}

export default PerformanceEvaluations;
