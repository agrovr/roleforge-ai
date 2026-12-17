import { HelpHubHeader } from "../components/HelpHubHeader";
import { RouteLoading } from "../components/RouteLoading";

export default function Loading() {
  return (
    <div className="help-hub-page">
      <RouteLoading header={<HelpHubHeader active="status" />} target="help-hub-main" label="Checking services…" />
    </div>
  );
}
