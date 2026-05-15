import { Link } from "react-router-dom";
import { AlertTriangle, Clock3, Hospital, PhoneCall } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { PublicFooter } from "@/components/layout/PublicFooter";

const emergencySteps = [
  {
    icon: AlertTriangle,
    title: "Stay calm and assess immediate risk",
    description: "Check breathing, consciousness, bleeding, and the immediate surroundings for safety.",
  },
  {
    icon: PhoneCall,
    title: "Call emergency support quickly",
    description: "Use local emergency numbers immediately for life-threatening conditions.",
  },
  {
    icon: Hospital,
    title: "Choose nearest suitable hospital",
    description: "Use HealthConnect hospital listings to identify nearby facilities and contact points.",
  },
  {
    icon: Clock3,
    title: "Track and communicate updates",
    description: "Share location details and follow response instructions until medical help arrives.",
  },
];

export default function EmergencyInfoPage() {
  return (
    <div className="min-h-screen bg-background pb-36 md:pb-0">
      <PublicNavbar />
      <section className="container mx-auto px-4 py-12 sm:py-16">
        <div className="mx-auto max-w-5xl">
          <p className="text-sm font-medium text-destructive">Emergency Info</p>
          <h1 className="mt-2 text-3xl sm:text-5xl font-bold tracking-tight">What to do in medical emergencies</h1>
          <p className="mt-4 text-muted-foreground">
            This page provides quick guidance for critical situations and explains how HealthConnect supports faster action.
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {emergencySteps.map((step) => (
              <div key={step.title} className="rounded-2xl border bg-card p-6">
                <div className="rounded-xl bg-destructive/10 p-2.5 w-fit">
                  <step.icon className="h-5 w-5 text-destructive" />
                </div>
                <h2 className="mt-4 text-lg font-semibold">{step.title}</h2>
                <p className="mt-2 text-sm text-muted-foreground">{step.description}</p>
              </div>
            ))}
          </div>

          <div className="mt-8 rounded-2xl border bg-muted/40 p-6">
            <h2 className="text-xl font-semibold">How HealthConnect helps</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              HealthConnect helps you find nearby hospitals, view doctor listings, and access emergency workflows designed to reduce response delay.
            </p>
          </div>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link to="/hospitals">
              <Button variant="destructive" className="w-full sm:w-auto">Find Nearby Hospitals</Button>
            </Link>
            <Link to="/">
              <Button variant="outline" className="w-full sm:w-auto">Back to Home</Button>
            </Link>
          </div>
        </div>
      </section>
      <PublicFooter />
    </div>
  );
}
