import { redirect } from "next/navigation";

/** De cockpit is de startpagina; bestaande links en bladwijzers blijven werken. */
export default function CockpitPage() {
  redirect("/");
}
