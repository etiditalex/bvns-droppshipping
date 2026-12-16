import { revalidatePath } from "next/cache";

/** Drop the saved homepage and department pages so a catalog change shows immediately. */
export function refreshShop(): void {
  revalidatePath("/", "layout");
}
