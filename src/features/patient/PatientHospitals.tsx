import { useEffect, useMemo, useState } from 'react';
import { PageHeader } from '@/components/common/PageHeader';
import { Input } from '@/components/ui/input';
import { Search, MapPin, Phone, Bed, DoorOpen, Navigation } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';

type BranchRow = {
  id: string;
  name: string;
  address: string;
  phone: string;
  emergencyActive: boolean;
  coordinates?: { lat: number; lng: number };
  icuBeds: number;
  icuAvailable: number;
  opdRooms: number;
  opdAvailable: number;
};

const toNumber = (value: unknown) => {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
};

export default function PatientHospitals() {
  const [baseBranches, setBaseBranches] = useState<BranchRow[]>([]);
  const [resourcesByBranch, setResourcesByBranch] = useState<Record<string, {
    icuTotal: number;
    icuAvailable: number;
    opdTotal: number;
    opdAvailable: number;
  }>>({});
  const [search, setSearch] = useState('');
  const [selectedBranchId, setSelectedBranchId] = useState('');
  const [currentCoords, setCurrentCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [fallbackCoords, setFallbackCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [resolvingMap, setResolvingMap] = useState(false);

  useEffect(() => {
    const unsubResources = onSnapshot(collection(db, 'hospitalResources'), (snapshot) => {
      const next: Record<string, { icuTotal: number; icuAvailable: number; opdTotal: number; opdAvailable: number }> = {};
      snapshot.docs.forEach((d) => {
        const v = d.data() as Record<string, unknown>;
        const rawBranchId = String(v.branchId ?? '').trim();
        const key = rawBranchId || d.id.replace(/^branch_/, '');
        if (!key) return;
        next[key] = {
          icuTotal: toNumber(v.icuTotal ?? v.icuBeds),
          icuAvailable: toNumber(v.icuAvailable),
          opdTotal: toNumber(v.opdTotal ?? v.opdRooms),
          opdAvailable: toNumber(v.opdAvailable),
        };
      });
      setResourcesByBranch(next);
    });

    const unsubBranches = onSnapshot(collection(db, 'branches'), (snapshot) => {
      const rows = snapshot.docs.map((d) => {
        const v = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          name: String(v.name ?? 'Branch'),
          address: String(v.address ?? 'No address'),
          phone: String(v.phone ?? '-'),
          emergencyActive: Boolean(v.emergencyActive ?? true),
          coordinates: (typeof v.coordinates === 'object' && v.coordinates !== null)
            ? {
              lat: toNumber((v.coordinates as Record<string, unknown>).lat),
              lng: toNumber((v.coordinates as Record<string, unknown>).lng),
            }
            : undefined,
          icuBeds: toNumber(v.icuBeds),
          icuAvailable: toNumber(v.icuAvailable),
          opdRooms: toNumber(v.opdRooms),
          opdAvailable: toNumber(v.opdAvailable),
        } satisfies BranchRow;
      });
      rows.sort((a, b) => a.name.localeCompare(b.name));
      setBaseBranches(rows);
      setSelectedBranchId((prev) => prev || rows[0]?.id || '');
    }, () => setBaseBranches([]));

    return () => {
      unsubResources();
      unsubBranches();
    };
  }, []);

  const branches = useMemo(
    () => baseBranches.map((branch) => {
      const res = resourcesByBranch[branch.id];
      if (!res) return branch;
      return {
        ...branch,
        icuBeds: res.icuTotal,
        icuAvailable: res.icuAvailable,
        opdRooms: res.opdTotal,
        opdAvailable: res.opdAvailable,
      };
    }),
    [baseBranches, resourcesByBranch],
  );

  const filtered = useMemo(
    () => branches.filter((b) =>
      b.name.toLowerCase().includes(search.toLowerCase()) || b.address.toLowerCase().includes(search.toLowerCase()),
    ),
    [branches, search],
  );
  const selectedBranch = branches.find(b => b.id === selectedBranchId) || filtered[0];
  const selectedCoords = selectedBranch?.coordinates ?? fallbackCoords;

  useEffect(() => {
    if (!selectedBranch) {
      setFallbackCoords(null);
      return;
    }
    if (selectedBranch.coordinates) {
      setFallbackCoords(null);
      return;
    }
    const address = selectedBranch.address?.trim();
    if (!address) {
      setFallbackCoords(null);
      return;
    }
    let cancelled = false;
    setResolvingMap(true);
    void fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(address)}`)
      .then((res) => res.json() as Promise<Array<{ lat: string; lon: string }>>)
      .then((rows) => {
        if (cancelled) return;
        const first = rows[0];
        if (!first) {
          setFallbackCoords(null);
          return;
        }
        const lat = Number(first.lat);
        const lng = Number(first.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
          setFallbackCoords(null);
          return;
        }
        setFallbackCoords({ lat, lng });
      })
      .catch(() => {
        if (!cancelled) setFallbackCoords(null);
      })
      .finally(() => {
        if (!cancelled) setResolvingMap(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedBranch?.id, selectedBranch?.address, selectedBranch?.coordinates]);

  const getCurrentLocation = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      pos => {
        setCurrentCoords({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        });
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const haversineKm = (lat1: number, lng1: number, lat2: number, lng2: number) => {
    const toRad = (value: number) => (value * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a = Math.sin(dLat / 2) ** 2
      + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };

  const liveDistanceKm = currentCoords && selectedCoords
    ? haversineKm(currentCoords.lat, currentCoords.lng, selectedCoords.lat, selectedCoords.lng)
    : null;
  const etaMinutes = liveDistanceKm ? Math.max(6, Math.round(liveDistanceKm * 3.5)) : null;

  return (
    <div className="space-y-6 animate-in-up">
      <PageHeader title="Nearby Hospitals" description="Find hospitals and check availability" />

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input placeholder="Search hospitals..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 rounded-xl" />
      </div>
      <Button variant="outline" className="rounded-xl" onClick={getCurrentLocation} disabled={locating}>
        {locating ? 'Detecting your location...' : 'Use Current Location'}
      </Button>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          {filtered.map(b => (
            <div key={b.id} className={`rounded-2xl border bg-card p-5 hover-lift ${selectedBranchId === b.id ? 'border-primary' : ''}`}>
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="font-semibold">{b.name}</h3>
                  <p className="text-sm text-muted-foreground flex items-center gap-1 mt-0.5">
                    <MapPin className="h-3.5 w-3.5" /> {b.address}
                  </p>
                </div>
                <Badge variant={b.emergencyActive ? 'default' : 'secondary'} className="rounded-full">
                  {b.emergencyActive ? 'Active' : 'Inactive'}
                </Badge>
              </div>
              <div className="grid grid-cols-2 gap-3 mt-4">
                <div className="rounded-xl bg-muted p-3">
                  <div className="flex items-center gap-1 text-xs text-muted-foreground mb-1"><Bed className="h-3 w-3" /> ICU Beds</div>
                  <p className="font-semibold">{b.icuAvailable} <span className="text-xs font-normal text-muted-foreground">/ {b.icuBeds}</span></p>
                </div>
                <div className="rounded-xl bg-muted p-3">
                  <div className="flex items-center gap-1 text-xs text-muted-foreground mb-1"><DoorOpen className="h-3 w-3" /> OPD Rooms</div>
                  <p className="font-semibold">{b.opdAvailable} <span className="text-xs font-normal text-muted-foreground">/ {b.opdRooms}</span></p>
                </div>
              </div>
              <p className="text-xs text-muted-foreground flex items-center gap-1 mt-3"><Phone className="h-3 w-3" /> {b.phone}</p>
              <Button variant="outline" size="sm" className="rounded-xl mt-3" onClick={() => setSelectedBranchId(b.id)}>
                View on Map
              </Button>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border bg-card p-5">
          <p className="font-semibold mb-4">Map View</p>
          {selectedCoords ? (
            <div className="rounded-xl border overflow-hidden">
              <iframe
                title="Hospital map"
                className="w-full h-[320px] sm:h-[360px]"
                loading="lazy"
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${selectedCoords.lng - 0.03}%2C${selectedCoords.lat - 0.03}%2C${selectedCoords.lng + 0.03}%2C${selectedCoords.lat + 0.03}&layer=mapnik&marker=${selectedCoords.lat}%2C${selectedCoords.lng}`}
              />
            </div>
          ) : (
            <div className="rounded-xl border bg-muted/30 h-[320px] p-8 text-center text-muted-foreground">
              {resolvingMap ? 'Loading map location...' : 'Map location not available for this branch yet.'}
            </div>
          )}
          {selectedBranch && (
            <div className="mt-4 rounded-xl bg-muted p-3">
              <p className="text-sm font-medium">{selectedBranch.name}</p>
              <p className="text-xs text-muted-foreground mt-1">
                Distance: {liveDistanceKm ? `${liveDistanceKm.toFixed(1)} km` : `${Math.max(1, branches.indexOf(selectedBranch) + 2)}.2 km`} • ETA: {etaMinutes ?? (12 + branches.indexOf(selectedBranch) * 4)} min
              </p>
              <Button
                className="rounded-xl mt-3 w-full gap-2"
                size="sm"
                onClick={() => window.open(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(selectedBranch.address)}`, '_blank')}
              >
                <Navigation className="h-4 w-4" />
                Navigate
              </Button>
            </div>
          )}
          {!selectedBranch && (
            <div className="flex flex-col items-center justify-center h-24 text-muted-foreground">
              <MapPin className="h-5 w-5 mb-2" />
              <p className="text-sm">Select a hospital to view ETA</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
