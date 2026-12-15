import { MessageSquareText } from "lucide-react";

import PlaceholderPage from "../components/PlaceholderPage";

function PerformanceReviews() {
  return (
    <PlaceholderPage
      icon={MessageSquareText}
      title="Performance Reviews"
      description="Review employee performance and manager feedback."
      summary="Performance reviews will bring evaluation results and manager feedback together so HR can complete review cycles consistently."
      planned={[
        "Run structured review cycles",
        "Review manager feedback and ratings",
        "Keep a history of completed reviews",
      ]}
    />
  );
}

export default PerformanceReviews;
