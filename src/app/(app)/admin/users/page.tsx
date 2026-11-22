import { requirePageAdmin } from "@/lib/session";
import { UsersAdmin } from "@/components/admin/misc-admin";

export default async function Page() {
  const me = await requirePageAdmin();
  return <UsersAdmin me={me.id} />;
}
