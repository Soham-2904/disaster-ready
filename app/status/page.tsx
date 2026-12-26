import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { IntegrationStatus } from "@/components/IntegrationStatus";

export const metadata = {
  title: "System status — DisasterReady",
  description: "Live connection checks for the Supabase and Gemini integrations.",
};

/**
 * Public integration status page.
 * The same panel appears in Profile/Settings, but those routes are protected
 * once Supabase is connected — this page keeps the checks reachable without
 * signing in, and never exposes credentials.
 */
export default function StatusPage() {
  return (
    <>
      <Navbar />
      <main id="main" className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-bold tracking-tight text-ink">System status</h1>
        <p className="mt-1 text-sm text-muted">
          These checks call the configured services directly. A missing credential is reported
          as <em>Not configured</em>; a credential that exists but is rejected or unreachable is
          reported as <em>Connection failed</em>.
        </p>
        <div className="mt-6">
          <IntegrationStatus />
        </div>
        <p className="mt-4 text-[12.5px] leading-relaxed text-muted">
          Credentials are read server-side only and are never returned to the browser. Disaster
          alerts, map locations and campaign statistics shown elsewhere in the app remain
          clearly-labelled demonstration data.
        </p>
      </main>
      <Footer />
    </>
  );
}
