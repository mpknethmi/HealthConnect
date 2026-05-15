import { Link } from "react-router-dom";
import { HeartPulse, ShieldCheck, Stethoscope, TimerReset } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { PublicFooter } from "@/components/layout/PublicFooter";

const benefits = [
  {
    icon: TimerReset,
    title: "Faster emergency response",
    description: "Reduces decision time during urgent care by connecting users to hospitals and support quickly.",
  },
  {
    icon: Stethoscope,
    title: "Better doctor access",
    description: "Helps patients discover specialists and availability with less effort.",
  },
  {
    icon: HeartPulse,
    title: "Unified care experience",
    description: "Brings emergency, hospitals, and doctors into one user-friendly platform.",
  },
  {
    icon: ShieldCheck,
    title: "Reliable and secure workflows",
    description: "Designed for healthcare-grade consistency and trust across care journeys.",
  },
];

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-background pb-36 md:pb-0">
      <PublicNavbar />
      <section className="container mx-auto px-4 py-12 sm:py-16">
        <div className="mx-auto max-w-6xl">
          <p className="text-sm font-medium text-primary">About HealthConnect</p>
          <h1 className="mt-2 text-3xl sm:text-5xl font-bold tracking-tight">Healthcare coordination that feels simple in urgent moments</h1>
          <p className="mt-4 max-w-3xl text-muted-foreground">
            HealthConnect is a digital healthcare platform built to help patients find care quickly, especially during emergencies.
          </p>

          <div className="mt-8 rounded-2xl border bg-card p-6 sm:p-8">
            <h2 className="text-2xl font-semibold">What problem are we solving?</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              In critical health situations, people lose time searching for hospitals, doctor availability, and emergency pathways.
              HealthConnect reduces this friction by providing a single place to discover nearby hospitals, connect with doctors,
              and understand the next best action.
            </p>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {benefits.map((item) => (
              <div key={item.title} className="rounded-2xl border bg-card p-6">
                <div className="rounded-xl bg-primary/10 p-2.5 w-fit">
                  <item.icon className="h-5 w-5 text-primary" />
                </div>
                <h3 className="mt-4 text-lg font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{item.description}</p>
              </div>
            ))}
          </div>

          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <Link to="/contact">
              <Button className="w-full sm:w-auto">Contact Our Team</Button>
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
