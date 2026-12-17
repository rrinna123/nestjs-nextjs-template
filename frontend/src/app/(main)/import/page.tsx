import { RequireAdmin } from "@/features/auth/require-auth";
import { ImportsView } from "@/features/imports/imports-view";

export default function Page() {
  return (
    <RequireAdmin>
      <ImportsView />
    </RequireAdmin>
  );
}
