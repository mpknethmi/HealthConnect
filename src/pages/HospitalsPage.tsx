import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, MapPin, Navigation, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { PublicFooter } from "@/components/layout/PublicFooter";

const hospitals = [
  {
    name: "CityCare Multispeciality Hospital",
    area: "Velachery, Chennai",
    address: "12 Lake View Road, Velachery, Chennai - 600042",
    contact: "+91 90000 12345",
    eta: "12 min",
    mapEmbed:
      "https://www.openstreetmap.org/export/embed.html?bbox=80.2000%2C12.9550%2C80.2400%2C12.9950&layer=mapnik&marker=12.9750%2C80.2200",
  },
  {
    name: "GreenLife Emergency & Trauma Center",
    area: "T. Nagar, Chennai",
    address: "44 Anna Salai, T. Nagar, Chennai - 600017",
    contact: "+91 90000 23456",
    eta: "16 min",
    mapEmbed:
      "https://www.openstreetmap.org/export/embed.html?bbox=80.2200%2C13.0250%2C80.2700%2C13.0650&layer=mapnik&marker=13.0450%2C80.2450",
  },
  {
    name: "NorthPoint General Hospital",
    area: "Anna Nagar, Chennai",
    address: "8 Second Avenue, Anna Nagar, Chennai - 600040",
    contact: "+91 90000 34567",
    eta: "21 min",
    mapEmbed:
      "https://www.openstreetmap.org/export/embed.html?bbox=80.1800%2C13.0600%2C80.2400%2C13.1100&layer=mapnik&marker=13.0850%2C80.2100",
  },
  {
    name: "Sunrise Medical Institute",
    area: "Adyar, Chennai",
    address: "97 LB Road, Adyar, Chennai - 600020",
    contact: "+91 90000 45678",
    eta: "18 min",
    mapEmbed:
      "https://www.openstreetmap.org/export/embed.html?bbox=80.2450%2C12.9800%2C80.3050%2C13.0200&layer=mapnik&marker=13.0000%2C80.2750",
  },
];

export default function HospitalsPage() {
  const [query, setQuery] = useState("");

  const filteredHospitals = useMemo(
    () =>
      hospitals.filter(
        (hospital) =>
          hospital.name.toLowerCase().includes(query.toLowerCase()) ||
          hospital.area.toLowerCase().includes(query.toLowerCase()),
      ),
    [query],
  );

  return (
    <div className="min-h-screen bg-background pb-36 md:pb-0">
      <PublicNavbar />
      <section className="container mx-auto px-4 py-12 sm:py-16">
        <div className="mx-auto max-w-6xl">
          <p className="text-sm font-medium text-primary">Hospitals</p>
          <h1 className="mt-2 text-3xl sm:text-5xl font-bold tracking-tight">Explore nearby hospitals without login</h1>
          <p className="mt-4 max-w-3xl text-muted-foreground">
            Quickly browse hospitals, location previews, and basic contact details to decide where to go in urgent situations.
          </p>

          <div className="mt-8 rounded-2xl border bg-card p-4 sm:p-5">
            <label htmlFor="hospital-search" className="text-sm font-medium">Search by hospital name or area</label>
            <Input
              id="hospital-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. Velachery, Trauma Center"
              className="mt-2"
            />
          </div>

          <div className="mt-6 space-y-4">
            {filteredHospitals.map((hospital) => (
              <div key={hospital.name} className="rounded-2xl border bg-card p-4 sm:p-6">
                <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="text-xl font-semibold">{hospital.name}</h2>
                        <p className="mt-1 text-sm text-muted-foreground">{hospital.area}</p>
                      </div>
                      <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                        ETA {hospital.eta}
                      </span>
                    </div>
                    <div className="mt-4 space-y-2 text-sm text-muted-foreground">
                      <p className="flex items-start gap-2">
                        <MapPin className="mt-0.5 h-4 w-4 text-primary" /> {hospital.address}
                      </p>
                      <p className="flex items-center gap-2">
                        <Phone className="h-4 w-4 text-primary" /> {hospital.contact}
                      </p>
                    </div>
                  </div>
                  <div className="rounded-xl border overflow-hidden">
                    <iframe title={`${hospital.name} map`} className="h-40 w-full" loading="lazy" src={hospital.mapEmbed} />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 rounded-2xl border bg-muted/40 p-4 sm:p-6">
            <p className="flex items-start gap-2 text-sm text-muted-foreground">
              <Navigation className="mt-0.5 h-4 w-4 text-primary" />
              Hospitals are shown for quick discovery. For live bed status and full emergency dispatch workflows, sign in to HealthConnect.
            </p>
          </div>

          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <Link to="/register">
              <Button className="w-full sm:w-auto">
                Create Account for Live Status <ArrowRight className="h-4 w-4" />
              </Button>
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
