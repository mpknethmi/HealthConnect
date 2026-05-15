import { useEffect, useState } from 'react';
import { MapPin } from 'lucide-react';
import { cn } from '@/lib/utils';

const CACHE_KEY = 'hc_public_status_v1';
const CACHE_MAX_AGE_MS = 10 * 60 * 1000;

type StatusCache = {
  locationLabel: string;
  temperatureLabel: string;
  ts: number;
};

/** Do not restore error strings — they block retries and look bad in the strip. */
function isCacheableLocationLabel(label: string) {
  const lower = label.toLowerCase();
  if (lower.includes('denied') || lower.includes('permission')) return false;
  if (lower.includes('unavailable') || lower.includes('detecting')) return false;
  return true;
}

function readCache(): StatusCache | null {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as StatusCache;
    if (
      typeof p?.locationLabel !== 'string' ||
      typeof p?.temperatureLabel !== 'string' ||
      typeof p?.ts !== 'number'
    ) {
      return null;
    }
    if (Date.now() - p.ts > CACHE_MAX_AGE_MS) return null;
    if (!isCacheableLocationLabel(p.locationLabel)) {
      sessionStorage.removeItem(CACHE_KEY);
      return null;
    }
    return p;
  } catch {
    return null;
  }
}

function writeCache(locationLabel: string, temperatureLabel: string) {
  if (!isCacheableLocationLabel(locationLabel)) return;
  try {
    sessionStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ locationLabel, temperatureLabel, ts: Date.now() } satisfies StatusCache),
    );
  } catch {
    /* ignore quota / private mode */
  }
}

async function fetchWeatherCelsius(latitude: number, longitude: number): Promise<number | null> {
  try {
    const weatherRes = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current_weather=true`,
    );
    const weatherData = await weatherRes.json();
    const temp = weatherData?.current_weather?.temperature;
    return typeof temp === 'number' ? temp : null;
  } catch {
    return null;
  }
}

/** Coarse IP-based position when the browser will not share GPS (no permission UI). */
async function fetchApproxFromIp(): Promise<{ lat: number; lon: number; label: string } | null> {
  try {
    const r = await fetch('https://get.geojs.io/v1/ip/geo.json');
    if (!r.ok) return null;
    const j = (await r.json()) as Record<string, string | undefined>;
    const lat = parseFloat(String(j.latitude ?? ''));
    const lon = parseFloat(String(j.longitude ?? ''));
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    const city = j.city?.trim();
    const region = j.region?.trim();
    const country = j.country?.trim();
    const parts = [city, region].filter(Boolean);
    const label =
      parts.length > 0
        ? `~${parts.join(', ')}${country && !parts.includes(country) ? ` · ${country}` : ''}`
        : country
          ? `~${country}`
          : 'Approximate (network)';
    return { lat, lon, label };
  } catch {
    return null;
  }
}

function initialLabels(): { location: string; temp: string; fromCache: boolean } {
  const c = readCache();
  if (c) {
    return { location: c.locationLabel, temp: c.temperatureLabel, fromCache: true };
  }
  return { location: 'Detecting location...', temp: '--°C', fromCache: false };
}

export type PublicStatusBarProps = {
  /** On routes without the fixed mobile emergency dock, pin the strip to the bottom (incl. safe area). */
  flushMobileBottom?: boolean;
};

export function PublicStatusBar({ flushMobileBottom = false }: PublicStatusBarProps) {
  const init = initialLabels();
  const [now, setNow] = useState(new Date());
  const [locationLabel, setLocationLabel] = useState(init.location);
  const [temperatureLabel, setTemperatureLabel] = useState(init.temp);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (init.fromCache) {
      return;
    }

    if (!navigator.geolocation) {
      let cancelled = false;
      void (async () => {
        const approx = await fetchApproxFromIp();
        if (cancelled) return;
        if (approx) {
          setLocationLabel(approx.label);
          const temp = await fetchWeatherCelsius(approx.lat, approx.lon);
          if (cancelled) return;
          const t = temp != null ? `${Math.round(temp)}°C` : '--°C';
          setTemperatureLabel(t);
          writeCache(approx.label, t);
        } else {
          setLocationLabel('Location unavailable');
          setTemperatureLabel('--°C');
        }
      })();
      return () => {
        cancelled = true;
      };
    }

    let cancelled = false;

    const applyCoords = async (latitude: number, longitude: number, label?: string) => {
      const loc = label ?? `${latitude.toFixed(3)}, ${longitude.toFixed(3)}`;
      if (cancelled) return;
      setLocationLabel(loc);
      const temp = await fetchWeatherCelsius(latitude, longitude);
      if (cancelled) return;
      const t = temp != null ? `${Math.round(temp)}°C` : '--°C';
      setTemperatureLabel(t);
      writeCache(loc, t);
    };

    const onGpsSuccess = (position: GeolocationPosition) => {
      const { latitude, longitude } = position.coords;
      void applyCoords(latitude, longitude);
    };

    const tryIpFallback = () => {
      void (async () => {
        const approx = await fetchApproxFromIp();
        if (cancelled) return;
        if (approx) {
          await applyCoords(approx.lat, approx.lon, approx.label);
          return;
        }
        setLocationLabel('Location unavailable');
        setTemperatureLabel('--°C');
      })();
    };

    const onGpsHardFail = () => {
      if (cancelled) return;
      setLocationLabel('Trying approximate location…');
      tryIpFallback();
    };

    // Fast-first: quick/cached fix, then accurate GPS if needed.
    navigator.geolocation.getCurrentPosition(
      onGpsSuccess,
      () => {
        navigator.geolocation.getCurrentPosition(onGpsSuccess, onGpsHardFail, {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0,
        });
      },
      { enableHighAccuracy: false, timeout: 2500, maximumAge: 120000 },
    );

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div
      className={cn(
        'fixed left-0 right-0 z-40 border-t bg-background/95 backdrop-blur md:bottom-0',
        flushMobileBottom
          ? 'bottom-0 [padding-bottom:env(safe-area-inset-bottom,0px)] md:pb-0'
          : 'bottom-[calc(3.5rem+env(safe-area-inset-bottom,0px))]',
      )}
    >
      <div className="container mx-auto flex items-center justify-between gap-3 px-4 py-2 text-[11px] sm:text-xs">
        <div className="text-muted-foreground truncate">
          <span className="font-semibold text-foreground">{now.toLocaleTimeString()}</span>
          <span className="mx-1">|</span>
          <span>{now.toLocaleDateString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}</span>
        </div>
        <div className="flex min-w-0 items-center justify-end gap-1 text-muted-foreground">
          <MapPin className="h-3 w-3 shrink-0" />
          <span className="truncate">{locationLabel}</span>
          <span className="mx-1">|</span>
          <span className="shrink-0">{temperatureLabel}</span>
        </div>
      </div>
    </div>
  );
}
