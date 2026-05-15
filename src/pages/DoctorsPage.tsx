import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Clock3, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { PublicFooter } from "@/components/layout/PublicFooter";

const doctors = [
  {
    name: "Dr. Priya Raman",
    specialty: "Cardiology",
    availability: "Mon-Sat, 09:00 AM - 01:00 PM",
    status: "Available today",
  },
  {
    name: "Dr. Arjun Menon",
    specialty: "Orthopedics",
    availability: "Mon-Fri, 04:00 PM - 08:00 PM",
    status: "Available tomorrow",
  },
  {
    name: "Dr. Meera Iyer",
    specialty: "Neurology",
    availability: "Tue-Sun, 10:00 AM - 02:00 PM",
    status: "Limited slots",
  },
  {
    name: "Dr. Vivek Shah",
    specialty: "General Medicine",
    availability: "Daily, 08:00 AM - 12:00 PM",
    status: "Available today",
  },
  {
    name: "Dr. Nisha Thomas",
    specialty: "Pediatrics",
    availability: "Mon-Sat, 11:00 AM - 03:00 PM",
    status: "Available today",
  },
  {
    name: "Dr. Karthik Rao",
    specialty: "Emergency Medicine",
    availability: "24/7 rotation support",
    status: "On emergency duty",
  },
];

export default function DoctorsPage() {
  const [search, setSearch] = useState("");
  const [specialtyFilter, setSpecialtyFilter] = useState("All");

  const specialties = ["All", ...Array.from(new Set(doctors.map((doctor) => doctor.specialty)))];

  const filteredDoctors = useMemo(
    () =>
      doctors.filter((doctor) => {
        const matchesSearch =
          doctor.name.toLowerCase().includes(search.toLowerCase()) ||
          doctor.specialty.toLowerCase().includes(search.toLowerCase());
        const matchesSpecialty = specialtyFilter === "All" || doctor.specialty === specialtyFilter;
        return matchesSearch && matchesSpecialty;
      }),
    [search, specialtyFilter],
  );

  return (
    <div className="min-h-screen bg-background pb-36 md:pb-0">
      <PublicNavbar />
      <section className="container mx-auto px-4 py-12 sm:py-16">
        <div className="mx-auto max-w-6xl">
          <p className="text-sm font-medium text-primary">Doctors</p>
          <h1 className="mt-2 text-3xl sm:text-5xl font-bold tracking-tight">Find doctors by specialty and availability</h1>
          <p className="mt-4 max-w-3xl text-muted-foreground">
            Explore available doctors and quickly identify who can support your care needs.
          </p>

          <div className="mt-8 rounded-2xl border bg-card p-4 sm:p-5">
            <label htmlFor="doctor-search" className="text-sm font-medium">Search doctor or specialty</label>
            <Input
              id="doctor-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="e.g. Cardiology, Dr. Priya"
              className="mt-2"
            />
            <div className="mt-3 flex flex-wrap gap-2">
              {specialties.map((specialty) => (
                <button
                  key={specialty}
                  type="button"
                  onClick={() => setSpecialtyFilter(specialty)}
                  className={`rounded-full border px-3 py-1 text-xs ${specialtyFilter === specialty ? "bg-primary text-primary-foreground border-primary" : "bg-background text-muted-foreground"}`}
                >
                  {specialty}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {filteredDoctors.map((doctor) => (
              <div key={doctor.name} className="rounded-2xl border bg-card p-6">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold">{doctor.name}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">{doctor.specialty}</p>
                  </div>
                  <Badge variant="secondary">{doctor.status}</Badge>
                </div>
                <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
                  <Stethoscope className="h-4 w-4 text-primary" /> Specialty care support
                </p>
                <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                  <Clock3 className="h-4 w-4 text-primary" /> {doctor.availability}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-10 flex flex-col gap-3 sm:flex-row">
            <Link to="/register">
              <Button className="w-full sm:w-auto">
                Join as Provider <ArrowRight className="h-4 w-4" />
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
