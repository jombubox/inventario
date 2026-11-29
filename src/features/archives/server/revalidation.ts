import "server-only";
import { revalidatePath } from "next/cache";

export function revalidateArchiveViews() {
  revalidatePath("/admin", "layout");
}
