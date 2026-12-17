import { PublicInfoHeader } from "../components/PublicInfoHeader";
import { RouteLoading } from "../components/RouteLoading";

export default function Loading() {
  return (
    <div className="public-info-page">
      <RouteLoading header={<PublicInfoHeader active="terms" />} target="public-info-main" label="Opening terms…" />
    </div>
  );
}
