import { DashboardShell } from "@/components/DashboardShell";
import { DemoBanner, SectionTitle } from "@/components/ui";
import { MapView } from "@/components/MapView";
import { isSupabaseConfigured } from "@/lib/supabase";

export default function MapPage() {
  return (
    <DashboardShell>
      {!isSupabaseConfigured && (
        <DemoBanner message="Showing demonstration locations only. Verified emergency resource data will be integrated from official sources." />
      )}
      <SectionTitle
        title="Emergency Resource Map"
        subtitle="Explore shelters, hospitals, fire stations and public resources. All locations shown are clearly labelled demonstrations."
      />
      <MapView />
    </DashboardShell>
  );
}
