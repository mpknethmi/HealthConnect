import { useState } from "react";
import { Link } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PublicNavbar() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleCloseMobileMenu = () => setMobileMenuOpen(false);

  return (
    <header className="sticky top-0 z-50 border-b bg-background/95">
      <div className="container mx-auto flex h-14 items-center justify-between px-3 sm:px-4">
        <Link to="/" className="flex min-w-0 items-center gap-2.5">
          <img src="/logo.png" alt="HealthConnect logo" className="h-7 w-7 shrink-0 object-contain" />
          <p className="min-w-0 text-xs font-semibold tracking-tight text-foreground sm:text-sm md:text-base">
            HealthConnect
          </p>
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm text-muted-foreground">
          <Link to="/hospitals" className="transition-colors hover:text-foreground">Hospitals</Link>
          <Link to="/doctors" className="transition-colors hover:text-foreground">Doctors</Link>
          <Link to="/about" className="transition-colors hover:text-foreground">About</Link>
          <Link to="/contact" className="transition-colors hover:text-foreground">Contact</Link>
          <Link to="/faq" className="transition-colors hover:text-foreground">FAQ</Link>
          <Link to="/emergency-info" className="transition-colors hover:text-foreground">Emergency Info</Link>
        </nav>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-md md:hidden"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </Button>
          <Link to="/patient/emergency" className="hidden md:block">
            <Button variant="destructive" size="sm" className="rounded-md px-3">Emergency</Button>
          </Link>
          <Link to="/login" className="hidden sm:block">
            <Button variant="ghost" size="sm" className="rounded-md px-2.5">Sign In</Button>
          </Link>
          <Link to="/register" className="hidden sm:block">
            <Button size="sm" className="rounded-md px-3">Get Started</Button>
          </Link>
        </div>
      </div>

      {mobileMenuOpen ? (
        <div className="border-t md:hidden">
          <div className="container mx-auto grid grid-cols-2 gap-2 px-3 py-3 text-sm">
            <Link to="/hospitals" onClick={handleCloseMobileMenu} className="rounded-md border bg-card px-3 py-2 text-muted-foreground transition-colors hover:text-foreground">Hospitals</Link>
            <Link to="/doctors" onClick={handleCloseMobileMenu} className="rounded-md border bg-card px-3 py-2 text-muted-foreground transition-colors hover:text-foreground">Doctors</Link>
            <Link to="/about" onClick={handleCloseMobileMenu} className="rounded-md border bg-card px-3 py-2 text-muted-foreground transition-colors hover:text-foreground">About</Link>
            <Link to="/contact" onClick={handleCloseMobileMenu} className="rounded-md border bg-card px-3 py-2 text-muted-foreground transition-colors hover:text-foreground">Contact</Link>
            <Link to="/faq" onClick={handleCloseMobileMenu} className="rounded-md border bg-card px-3 py-2 text-muted-foreground transition-colors hover:text-foreground">FAQ</Link>
            <Link to="/emergency-info" onClick={handleCloseMobileMenu} className="rounded-md border bg-card px-3 py-2 text-muted-foreground transition-colors hover:text-foreground">Emergency Info</Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}
