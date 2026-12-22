import { RequireAdmin } from "@/features/auth/require-auth";
import { ModelsView } from "@/features/models/models-view";

export default function Page() {
  return (
    <RequireAdmin>
      <ModelsView />
    </RequireAdmin>
  );
}
