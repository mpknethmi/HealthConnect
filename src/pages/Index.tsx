import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Heart, Calendar, FileText, Shield, Ambulance, Users, ArrowRight, Clock3, MapPin, Stethoscope, ChevronRight } from 'lucide-react';
import { PublicNavbar } from '@/components/layout/PublicNavbar';
import { PublicFooter } from '@/components/layout/PublicFooter';

const features = [
  {
    icon: Ambulance,
    title: 'Emergency Services',
    description: 'One-tap ambulance requests with live tracking and nearest hospital routing.',
    className: 'sm:col-span-2 lg:col-span-2 lg:row-span-2',
    iconClassName: 'bg-destructive/10',
  },
  {
    icon: Calendar,
    title: 'Smart Scheduling',
    description: 'Book appointments with top specialists in just a few taps.',
    className: 'sm:col-span-1',
    iconClassName: 'bg-primary/10',
  },
  {
    icon: FileText,
    title: 'Digital Health Records',
    description: 'Access prescriptions, lab results, and visit history anytime.',
    className: 'sm:col-span-1',
    iconClassName: 'bg-primary/10',
  },
  {
    icon: Shield,
    title: 'Secure & Private',
    description: 'Your health data is protected with enterprise-grade security controls.',
    className: 'sm:col-span-1',
    iconClassName: 'bg-primary/10',
  },
  {
    icon: Users,
    title: 'Connected Care',
    description: 'Doctors, patients, and admins connected on one unified platform.',
    className: 'sm:col-span-2 lg:col-span-2',
    iconClassName: 'bg-primary/10',
  },
];

const stats = [
  { value: '20k+', label: 'Patients Supported' },
  { value: '350+', label: 'Verified Doctors' },
  { value: '<10 min', label: 'Emergency Dispatch' },
  { value: '24/7', label: 'Care Availability' },
];

const quickHighlights = [
  { icon: Clock3, title: 'Fast Booking', subtitle: 'Find and book in minutes' },
  { icon: MapPin, title: 'Nearby Hospitals', subtitle: 'Live location-based access' },
  { icon: Stethoscope, title: 'Doctor Access', subtitle: 'Specialists across branches' },
];

const bentoCards = [
  {
    title: '24/7 Emergency Support',
    description: 'One-tap SOS, live ambulance timeline, and nearest branch routing.',
    image: 'https://images.unsplash.com/photo-1579684385127-1ef15d508118?auto=format&fit=crop&w=1200&q=80',
    className: 'sm:col-span-2 lg:col-span-2 lg:row-span-2',
  },
  {
    title: 'Digital Records',
    description: 'Prescriptions, labs, and visit history in one secure place.',
    image: 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=1200&q=80',
    className: 'sm:col-span-1',
  },
  {
    title: 'Nearby Hospitals',
    description: 'Map view with bed availability, ETA, and quick navigation.',
    image: 'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1200&q=80',
    className: 'sm:col-span-1',
  },
  {
    title: 'Doctor Network',
    description: 'Specialists across cardiology, neuro, ortho, and more.',
    image: 'https://physiciansthrive.com/wp-content/uploads/2022/11/student-doctor-network.jpg',
    className: 'sm:col-span-2 lg:col-span-2',
  },
];

export default function LandingPage() {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="min-h-screen bg-background pb-36 md:pb-16">
      <PublicNavbar />

      <section className="container mx-auto px-4 pt-8 pb-12 sm:pt-12 sm:pb-16">
        <div className="mx-auto max-w-6xl">
          <div className="animate-in-up inline-flex items-center gap-2 rounded-full bg-accent px-4 py-1.5 text-xs sm:text-sm text-accent-foreground mb-4">
            <Heart className="h-3.5 w-3.5" /> Mobile-first Healthcare Platform
          </div>

          <div className="grid gap-8 lg:grid-cols-2 lg:items-center">
            <div className="animate-in-up">
              <p className="text-sm font-medium text-primary">Emergency Response</p>
              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-tight mt-2">
                Need urgent care?
              </h1>
              <p className="text-base sm:text-lg text-muted-foreground mt-4 max-w-xl">
                One tap ambulance request with live status tracking and hospital routing.
              </p>
              <div className="mt-6 flex flex-col sm:flex-row gap-3">
                <Link to="/register" className="w-full sm:w-auto">
                  <Button size="lg" className="rounded-xl w-full sm:w-auto gap-2 px-8">
                    Create Free Account <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link to="/login" className="w-full sm:w-auto">
                  <Button size="lg" variant="outline" className="rounded-xl w-full sm:w-auto px-8">Patient Login</Button>
                </Link>
              </div>
              <div className="mt-6 grid grid-cols-3 gap-2">
                {quickHighlights.map(item => (
                  <div key={item.title} className="rounded-xl border bg-card px-3 py-2">
                    <item.icon className="h-4 w-4 text-primary mb-1.5" />
                    <p className="text-xs font-medium">{item.title}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="animate-in-up p-0 sm:p-0">
              <div className="relative rounded-2xl overflow-hidden min-h-[280px] sm:min-h-[340px]">
                <img
                  src="https://img.freepik.com/premium-vector/medical-healthcare-illustration_1073071-40653.jpg"
                  alt="Healthcare team with patient"
                  className="absolute inset-0 h-full w-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y bg-muted/40">
        <div className="container mx-auto px-4 py-8 sm:py-10">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {stats.map(stat => (
              <div key={stat.label} className="rounded-2xl border bg-card p-4 text-center">
                <p className="text-lg sm:text-2xl font-bold text-primary">{stat.value}</p>
                <p className="text-xs sm:text-sm text-muted-foreground mt-1">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="container mx-auto px-4 py-12 sm:py-16">
        <h2 className="text-2xl sm:text-3xl font-bold text-center mb-8 sm:mb-10">Everything You Need</h2>
        <div className="grid auto-rows-[180px] gap-4 sm:gap-6 sm:grid-cols-2 lg:grid-cols-3 max-w-5xl mx-auto">
          {features.map((f, i) => (
            <div
              key={f.title}
              className={`rounded-2xl border bg-card p-6 hover-lift animate-in-up flex flex-col ${f.className}`}
              style={{ animationDelay: `${i * 100}ms` }}
            >
              <div className={`rounded-xl p-3 w-fit mb-4 ${f.iconClassName}`}>
                <f.icon className="h-5 w-5 text-primary" />
              </div>
              <h3 className="font-semibold mb-2">{f.title}</h3>
              <p className="text-sm text-muted-foreground max-w-sm">{f.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="container mx-auto px-4 pb-12 sm:pb-16">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-2xl sm:text-3xl font-bold">Care Experience</h2>
            <Link to="/register" className="hidden sm:flex items-center text-sm text-primary font-medium hover:underline">
              Start now <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 auto-rows-[180px] sm:auto-rows-[190px]">
            {bentoCards.map(card => (
              <div key={card.title} className={`group relative overflow-hidden rounded-2xl border ${card.className}`}>
                <img src={card.image} alt={card.title} className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />
                <div className="relative z-10 h-full p-4 sm:p-5 text-white flex flex-col justify-end">
                  <p className="text-base sm:text-lg font-semibold">{card.title}</p>
                  <p className="text-xs sm:text-sm opacity-90 mt-1 max-w-md">{card.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="container mx-auto px-4 py-12 sm:py-16">
        <div className="rounded-3xl gradient-primary p-6 sm:p-12 text-primary-foreground text-center">
          <h2 className="text-2xl sm:text-4xl font-bold mb-3 sm:mb-4">Ready to get started?</h2>
          <p className="text-sm sm:text-lg opacity-90 mb-5 sm:mb-6">Join thousands of patients and healthcare providers on HealthConnect.</p>
          <div className="flex flex-col sm:flex-row justify-center gap-3">
            <Link to="/register"><Button size="lg" variant="secondary" className="rounded-xl px-8 w-full sm:w-auto">Create Free Account</Button></Link>
            <Link to="/login"><Button size="lg" variant="secondary" className="rounded-xl px-8 w-full sm:w-auto">Sign In</Button></Link>
          </div>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
