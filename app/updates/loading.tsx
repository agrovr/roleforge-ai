import { PublicInfoHeader } from "../components/PublicInfoHeader";
import { RouteLoading } from "../components/RouteLoading";

export default function Loading() {
  return (
    <div className="public-info-page">
      <RouteLoading header={<PublicInfoHeader active="updates" />} target="public-info-main" label="Loading updates…" />
    </div>
  );
}
